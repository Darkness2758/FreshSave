import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth, requireRole, type AuthedRequest } from "../auth.js";
import { computeOrderAmounts, generatePickupCode } from "../utils.js";
import { broadcastEvent } from "../realtime.js";
import { markExpiredNoShows } from "../services/noShow.js";

const router = Router();

const reserveSchema = z.object({
  listingId: z.string().min(1),
  quantity: z.number().int().min(1).max(10)
});

class AppError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function reserveListingAtomic(
  customerId: string,
  listingId: string,
  quantity: number
) {
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const listing = await tx.listing.findUnique({
      where: { id: listingId },
      include: { shop: true }
    });

    if (!listing) {
      throw new AppError(404, "Listing not found");
    }

    if (listing.shop.status !== "APPROVED") {
      throw new AppError(403, "This shop is not approved to accept reservations");
    }

    if (!listing.isActive) {
      throw new AppError(409, "This listing is no longer active");
    }

    if (listing.pickupEnd <= now || listing.useByTime <= now) {
      throw new AppError(409, "This listing has expired and cannot be reserved");
    }

    if (listing.quantityAvailable < quantity) {
      throw new AppError(
        409,
        listing.quantityAvailable === 0
          ? "This listing is sold out"
          : `Only ${listing.quantityAvailable} left in stock`
      );
    }

    const decremented = await tx.listing.updateMany({
      where: {
        id: listingId,
        isActive: true,
        quantityAvailable: { gte: quantity },
        pickupEnd: { gt: now },
        useByTime: { gt: now }
      },
      data: {
        quantityAvailable: { decrement: quantity }
      }
    });

    if (decremented.count === 0) {
      throw new AppError(409, "Sorry, stock just ran out or the pickup window closed");
    }

    let pickupCode = generatePickupCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const exists = await tx.order.findUnique({ where: { pickupCode } });
      if (!exists) break;
      pickupCode = generatePickupCode();
    }

    const amounts = computeOrderAmounts(
      listing.originalPricePaise,
      listing.discountedPricePaise,
      quantity
    );

    const order = await tx.order.create({
      data: {
        customerId,
        shopId: listing.shopId,
        listingId: listing.id,
        quantity,
        unitPricePaise: listing.discountedPricePaise,
        totalAmountPaise: amounts.totalAmountPaise,
        originalTotalPaise: amounts.originalTotalPaise,
        commissionPaise: amounts.commissionPaise,
        shopEarningsPaise: amounts.shopEarningsPaise,
        pickupCode,
        status: "RESERVED",
        paymentMethod: "DEMO",
        pickupWindowStart: listing.pickupStart,
        pickupWindowEnd: listing.pickupEnd
      },
      include: {
        listing: {
          select: {
            id: true,
            title: true,
            imageUrl: true,
            isSurpriseBag: true,
            isVeg: true
          }
        },
        shop: {
          select: {
            id: true,
            name: true,
            address: true,
            neighborhood: true
          }
        }
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: customerId,
        action: "ORDER_RESERVED",
        entityType: "ORDER",
        entityId: order.id,
        metadata: JSON.stringify({
          listingId: listing.id,
          quantity,
          totalAmountPaise: amounts.totalAmountPaise
        })
      }
    });

    return order;
  });
}

router.post("/reserve", requireAuth, requireRole("CUSTOMER"), async (req: AuthedRequest, res) => {
  const parsed = reserveSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid reservation request" });
    return;
  }

  try {
    const order = await reserveListingAtomic(
      req.user!.id,
      parsed.data.listingId,
      parsed.data.quantity
    );
    broadcastEvent("LISTING_UPDATED", parsed.data.listingId);
    broadcastEvent("ORDER_UPDATED", order.id);
    res.status(201).json({ order });
  } catch (err) {
    if (err instanceof AppError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Could not complete reservation" });
  }
});

router.get("/mine", requireAuth, requireRole("CUSTOMER"), async (req: AuthedRequest, res) => {
  await markExpiredNoShows();

  const orders = await prisma.order.findMany({
    where: { customerId: req.user!.id },
    include: {
      listing: {
        select: {
          id: true,
          title: true,
          imageUrl: true,
          isSurpriseBag: true,
          isVeg: true,
          useByTime: true
        }
      },
      shop: {
        select: {
          id: true,
          name: true,
          address: true,
          neighborhood: true,
          category: true
        }
      }
    },
    orderBy: { createdAt: "desc" }
  });

  let totalSavedPaise = 0;
  let mealsRescued = 0;
  let activeOrders = 0;
  let completedOrders = 0;
  let noShows = 0;

  for (const order of orders) {
    if (order.status === "PICKED_UP") {
      completedOrders += 1;
      mealsRescued += order.quantity;
      totalSavedPaise += Math.max(0, order.originalTotalPaise - order.totalAmountPaise);
    } else if (order.status === "RESERVED") {
      activeOrders += 1;
    } else if (order.status === "NO_SHOW") {
      noShows += 1;
    }
  }

  res.json({
    orders,
    summary: {
      totalSavedPaise,
      mealsRescued,
      activeOrders,
      completedOrders,
      noShows
    }
  });
});

export default router;
