import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth, requireRole, type AuthedRequest } from "../auth.js";
import { broadcastEvent } from "../realtime.js";
import { markExpiredNoShows } from "../services/noShow.js";

const router = Router();

router.use(requireAuth, requireRole("ADMIN"));

const shopStatusSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  rejectionReason: z.string().max(300).optional().nullable()
});

router.get("/overview", async (_req, res) => {
  await markExpiredNoShows();
  const now = new Date();

  const [shops, orders, liveListings, auditLogs] = await Promise.all([
    prisma.shop.findMany({
      include: {
        owner: { select: { fullName: true, email: true, phone: true } },
        _count: { select: { listings: true, orders: true } }
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }]
    }),
    prisma.order.findMany({
      include: {
        customer: { select: { fullName: true, email: true } },
        shop: { select: { id: true, name: true } },
        listing: { select: { title: true, isSurpriseBag: true } }
      },
      orderBy: { createdAt: "desc" }
    }),
    prisma.listing.count({
      where: {
        isActive: true,
        quantityAvailable: { gt: 0 },
        pickupEnd: { gt: now },
        useByTime: { gt: now },
        shop: { status: "APPROVED" }
      }
    }),
    prisma.auditLog.findMany({
      include: {
        actor: { select: { fullName: true, email: true, role: true } }
      },
      orderBy: { createdAt: "desc" },
      take: 25
    })
  ]);

  let gmvPaise = 0;
  let commissionEarnedPaise = 0;
  let shopPayoutPaise = 0;
  let mealsSaved = 0;
  let pickedUpOrders = 0;
  let reservedOrders = 0;
  let noShowOrders = 0;
  let customerSavingsPaise = 0;

  const shopStatsMap = new Map<
    string,
    {
      shopId: string;
      shopName: string;
      gmvPaise: number;
      commissionPaise: number;
      payoutPaise: number;
      mealsSaved: number;
      pickedUpCount: number;
      reservedCount: number;
      noShowCount: number;
    }
  >();

  for (const shop of shops) {
    shopStatsMap.set(shop.id, {
      shopId: shop.id,
      shopName: shop.name,
      gmvPaise: 0,
      commissionPaise: 0,
      payoutPaise: 0,
      mealsSaved: 0,
      pickedUpCount: 0,
      reservedCount: 0,
      noShowCount: 0
    });
  }

  for (const order of orders) {
    const entry = shopStatsMap.get(order.shopId);
    if (order.status === "PICKED_UP") {
      pickedUpOrders += 1;
      gmvPaise += order.totalAmountPaise;
      commissionEarnedPaise += order.commissionPaise;
      shopPayoutPaise += order.shopEarningsPaise;
      mealsSaved += order.quantity;
      customerSavingsPaise += Math.max(0, order.originalTotalPaise - order.totalAmountPaise);
      if (entry) {
        entry.pickedUpCount += 1;
        entry.gmvPaise += order.totalAmountPaise;
        entry.commissionPaise += order.commissionPaise;
        entry.payoutPaise += order.shopEarningsPaise;
        entry.mealsSaved += order.quantity;
      }
    } else if (order.status === "RESERVED") {
      reservedOrders += 1;
      if (entry) entry.reservedCount += 1;
    } else if (order.status === "NO_SHOW") {
      noShowOrders += 1;
      if (entry) entry.noShowCount += 1;
    }
  }

  const pendingShops = shops.filter((s) => s.status === "PENDING").length;
  const approvedShops = shops.filter((s) => s.status === "APPROVED").length;
  const rejectedShops = shops.filter((s) => s.status === "REJECTED").length;
  const finalizedOrders = pickedUpOrders + noShowOrders;
  const completionRate =
    finalizedOrders > 0 ? Math.round((pickedUpOrders / finalizedOrders) * 100) : 100;
  const noShowRate =
    finalizedOrders > 0 ? Math.round((noShowOrders / finalizedOrders) * 100) : 0;

  const revenueByShop = Array.from(shopStatsMap.values()).sort(
    (a, b) => b.gmvPaise - a.gmvPaise
  );

  res.json({
    metrics: {
      gmvPaise,
      commissionEarnedPaise,
      shopPayoutPaise,
      customerSavingsPaise,
      mealsSaved,
      totalOrders: orders.length,
      pickedUpOrders,
      reservedOrders,
      noShowOrders,
      completionRate,
      noShowRate,
      liveListings,
      pendingShops,
      approvedShops,
      rejectedShops,
      totalShops: shops.length
    },
    revenueByShop,
    shops,
    orders,
    auditLogs
  });
});

router.patch("/shops/:id/status", async (req: AuthedRequest, res) => {
  const parsed = shopStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid status update" });
    return;
  }

  const shopId = String(req.params.id);
  const existing = await prisma.shop.findUnique({ where: { id: shopId } });
  if (!existing) {
    res.status(404).json({ error: "Shop not found" });
    return;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const shop = await tx.shop.update({
      where: { id: existing.id },
      data: {
        status: parsed.data.status,
        rejectionReason:
          parsed.data.status === "REJECTED"
            ? parsed.data.rejectionReason?.trim() || "Verification details could not be approved"
            : null
      }
    });

    if (parsed.data.status === "REJECTED") {
      await tx.listing.updateMany({
        where: { shopId: existing.id },
        data: { isActive: false }
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: parsed.data.status === "APPROVED" ? "SHOP_APPROVED" : "SHOP_REJECTED",
        entityType: "SHOP",
        entityId: shop.id,
        metadata: JSON.stringify({
          shopName: shop.name,
          rejectionReason: shop.rejectionReason
        })
      }
    });

    return shop;
  });

  broadcastEvent("SHOP_UPDATED", updated.id);
  broadcastEvent("LISTING_UPDATED");
  res.json({ shop: updated });
});

export default router;
