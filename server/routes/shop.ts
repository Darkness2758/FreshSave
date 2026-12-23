import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth, requireRole, type AuthedRequest } from "../auth.js";
import { formatListingDto } from "../utils.js";
import { broadcastEvent } from "../realtime.js";
import { markExpiredNoShows } from "../services/noShow.js";

const router = Router();

const uploadsDir = path.resolve(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || ".jpg";
    const safeExt = [".jpg", ".jpeg", ".png", ".webp"].includes(ext) ? ext : ".jpg";
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${safeExt}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  }
});

const listingBodySchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().max(600).optional().default(""),
  category: z.enum(["SURPRISE_BAG", "BAKERY", "CAFE", "RESTAURANT", "SWEET_SHOP"]),
  isSurpriseBag: z.boolean().default(false),
  allergens: z.array(z.string()).default([]),
  isVeg: z.boolean().default(true),
  originalPricePaise: z.number().int().positive(),
  discountedPricePaise: z.number().int().positive(),
  quantityTotal: z.number().int().min(1).max(200),
  pickupStart: z.string(),
  pickupEnd: z.string(),
  useByTime: z.string(),
  imageUrl: z.string().max(500).optional().nullable(),
  isActive: z.boolean().optional().default(true)
});

class VerifyError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function verifyPickupCodeAtomic(
  shopId: string,
  verifierId: string,
  rawCode: string
) {
  const code = rawCode.trim().toUpperCase();
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { pickupCode: code },
      include: {
        customer: { select: { id: true, fullName: true, email: true, phone: true } },
        listing: { select: { id: true, title: true, isSurpriseBag: true, isVeg: true } }
      }
    });

    if (!order) {
      throw new VerifyError(404, "Pickup code not found");
    }

    if (order.shopId !== shopId) {
      throw new VerifyError(403, "This pickup code belongs to another shop");
    }

    if (order.status === "PICKED_UP") {
      throw new VerifyError(409, "This pickup code has already been redeemed");
    }

    if (order.status === "NO_SHOW" || order.pickupWindowEnd < now) {
      await tx.order.updateMany({
        where: { id: order.id, status: "RESERVED" },
        data: { status: "NO_SHOW" }
      });
      throw new VerifyError(409, "Pickup window has expired. Order is marked as a no-show");
    }

    if (order.status !== "RESERVED") {
      throw new VerifyError(409, `Order cannot be redeemed (status: ${order.status})`);
    }

    const updated = await tx.order.updateMany({
      where: {
        id: order.id,
        shopId,
        status: "RESERVED",
        pickupWindowEnd: { gte: now }
      },
      data: {
        status: "PICKED_UP",
        verifiedAt: now,
        verifiedById: verifierId
      }
    });

    if (updated.count === 0) {
      throw new VerifyError(409, "This pickup code was already redeemed or expired");
    }

    await tx.auditLog.create({
      data: {
        actorId: verifierId,
        action: "PICKUP_VERIFIED",
        entityType: "ORDER",
        entityId: order.id,
        metadata: JSON.stringify({ pickupCode: code })
      }
    });

    const refreshed = await tx.order.findUnique({
      where: { id: order.id },
      include: {
        customer: { select: { id: true, fullName: true, email: true, phone: true } },
        listing: { select: { id: true, title: true, isSurpriseBag: true, isVeg: true } }
      }
    });

    return refreshed!;
  });
}

router.use(requireAuth, requireRole("SHOP"));

async function getOwnerShop(ownerId: string) {
  return prisma.shop.findUnique({ where: { ownerId } });
}

router.post("/upload", upload.single("image"), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: "No image file provided" });
    return;
  }
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});

router.get("/dashboard", async (req: AuthedRequest, res) => {
  await markExpiredNoShows();
  const shop = await getOwnerShop(req.user!.id);
  if (!shop) {
    res.status(404).json({ error: "Shop profile not found" });
    return;
  }

  const now = new Date();
  const [orders, listings] = await Promise.all([
    prisma.order.findMany({
      where: { shopId: shop.id },
      include: {
        customer: { select: { fullName: true, email: true } },
        listing: { select: { title: true, isSurpriseBag: true } }
      },
      orderBy: { createdAt: "desc" }
    }),
    prisma.listing.findMany({
      where: { shopId: shop.id }
    })
  ]);

  let grossSalesPaise = 0;
  let commissionPaise = 0;
  let netEarningsPaise = 0;
  let mealsRescued = 0;
  let reservedCount = 0;
  let pickedUpCount = 0;
  let noShowCount = 0;

  for (const order of orders) {
    if (order.status === "PICKED_UP") {
      pickedUpCount += 1;
      mealsRescued += order.quantity;
      grossSalesPaise += order.totalAmountPaise;
      commissionPaise += order.commissionPaise;
      netEarningsPaise += order.shopEarningsPaise;
    } else if (order.status === "RESERVED") {
      reservedCount += 1;
    } else if (order.status === "NO_SHOW") {
      noShowCount += 1;
    }
  }

  const activeListings = listings.filter(
    (item) => item.isActive && item.quantityAvailable > 0 && item.pickupEnd > now && item.useByTime > now
  ).length;

  res.json({
    shop,
    metrics: {
      grossSalesPaise,
      commissionPaise,
      netEarningsPaise,
      mealsRescued,
      reservedCount,
      pickedUpCount,
      noShowCount,
      activeListings,
      totalListings: listings.length
    },
    recentOrders: orders.slice(0, 20)
  });
});

router.get("/listings", async (req: AuthedRequest, res) => {
  const shop = await getOwnerShop(req.user!.id);
  if (!shop) {
    res.status(404).json({ error: "Shop profile not found" });
    return;
  }

  const rows = await prisma.listing.findMany({
    where: { shopId: shop.id },
    orderBy: { createdAt: "desc" }
  });

  res.json({ shop, listings: rows.map(formatListingDto) });
});

router.post("/listings", async (req: AuthedRequest, res) => {
  const shop = await getOwnerShop(req.user!.id);
  if (!shop) {
    res.status(404).json({ error: "Shop profile not found" });
    return;
  }

  if (shop.status !== "APPROVED") {
    res.status(403).json({ error: "Only approved shops can publish listings" });
    return;
  }

  const parsed = listingBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid listing details" });
    return;
  }

  const data = parsed.data;
  if (data.discountedPricePaise >= data.originalPricePaise) {
    res.status(400).json({ error: "Discounted price must be lower than original price" });
    return;
  }

  const pickupStart = new Date(data.pickupStart);
  const pickupEnd = new Date(data.pickupEnd);
  const useByTime = new Date(data.useByTime);

  if (
    Number.isNaN(pickupStart.getTime()) ||
    Number.isNaN(pickupEnd.getTime()) ||
    Number.isNaN(useByTime.getTime())
  ) {
    res.status(400).json({ error: "Please provide valid pickup and use-by times" });
    return;
  }

  if (pickupEnd <= pickupStart) {
    res.status(400).json({ error: "Pickup end time must be after start time" });
    return;
  }

  if (pickupEnd <= new Date()) {
    res.status(400).json({ error: "Pickup window must end in the future" });
    return;
  }

  if (useByTime < pickupEnd) {
    res.status(400).json({ error: "Use-by time must be at or after pickup end time" });
    return;
  }

  const created = await prisma.listing.create({
    data: {
      shopId: shop.id,
      title: data.title.trim(),
      description: data.description.trim(),
      category: data.isSurpriseBag ? "SURPRISE_BAG" : data.category,
      isSurpriseBag: data.isSurpriseBag,
      allergens: JSON.stringify(data.allergens),
      isVeg: data.isVeg,
      originalPricePaise: data.originalPricePaise,
      discountedPricePaise: data.discountedPricePaise,
      quantityTotal: data.quantityTotal,
      quantityAvailable: data.quantityTotal,
      pickupStart,
      pickupEnd,
      useByTime,
      imageUrl: data.imageUrl?.trim() || null,
      isActive: data.isActive
    }
  });

  broadcastEvent("LISTING_UPDATED", created.id);
  res.status(201).json({ listing: formatListingDto(created) });
});

router.patch("/listings/:id", async (req: AuthedRequest, res) => {
  const shop = await getOwnerShop(req.user!.id);
  if (!shop) {
    res.status(404).json({ error: "Shop profile not found" });
    return;
  }

  const listingId = String(req.params.id);
  const existing = await prisma.listing.findUnique({ where: { id: listingId } });
  if (!existing || existing.shopId !== shop.id) {
    res.status(404).json({ error: "Listing not found" });
    return;
  }

  const partialSchema = listingBodySchema.partial();
  const parsed = partialSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid listing update" });
    return;
  }

  const data = parsed.data;
  if (data.isActive === true && shop.status !== "APPROVED") {
    res.status(403).json({ error: "Only approved shops can publish listings" });
    return;
  }

  const nextOriginal = data.originalPricePaise ?? existing.originalPricePaise;
  const nextDiscounted = data.discountedPricePaise ?? existing.discountedPricePaise;
  if (nextDiscounted >= nextOriginal) {
    res.status(400).json({ error: "Discounted price must be lower than original price" });
    return;
  }

  const soldCount = existing.quantityTotal - existing.quantityAvailable;
  let nextQtyTotal = existing.quantityTotal;
  let nextQtyAvailable = existing.quantityAvailable;
  if (data.quantityTotal !== undefined) {
    if (data.quantityTotal < soldCount) {
      res.status(400).json({
        error: `Quantity cannot be lower than already reserved count (${soldCount})`
      });
      return;
    }
    nextQtyTotal = data.quantityTotal;
    nextQtyAvailable = data.quantityTotal - soldCount;
  }

  const nextStart = data.pickupStart ? new Date(data.pickupStart) : existing.pickupStart;
  const nextEnd = data.pickupEnd ? new Date(data.pickupEnd) : existing.pickupEnd;
  const nextUseBy = data.useByTime ? new Date(data.useByTime) : existing.useByTime;

  if (nextEnd <= nextStart) {
    res.status(400).json({ error: "Pickup end time must be after start time" });
    return;
  }

  if (nextUseBy < nextEnd) {
    res.status(400).json({ error: "Use-by time must be at or after pickup end time" });
    return;
  }

  const updated = await prisma.listing.update({
    where: { id: existing.id },
    data: {
      title: data.title !== undefined ? data.title.trim() : existing.title,
      description: data.description !== undefined ? data.description.trim() : existing.description,
      category:
        data.isSurpriseBag === true
          ? "SURPRISE_BAG"
          : data.category !== undefined
            ? data.category
            : existing.category,
      isSurpriseBag: data.isSurpriseBag ?? existing.isSurpriseBag,
      allergens: data.allergens !== undefined ? JSON.stringify(data.allergens) : existing.allergens,
      isVeg: data.isVeg ?? existing.isVeg,
      originalPricePaise: nextOriginal,
      discountedPricePaise: nextDiscounted,
      quantityTotal: nextQtyTotal,
      quantityAvailable: nextQtyAvailable,
      pickupStart: nextStart,
      pickupEnd: nextEnd,
      useByTime: nextUseBy,
      imageUrl: data.imageUrl !== undefined ? data.imageUrl?.trim() || null : existing.imageUrl,
      isActive: data.isActive ?? existing.isActive
    }
  });

  broadcastEvent("LISTING_UPDATED", updated.id);
  res.json({ listing: formatListingDto(updated) });
});

router.delete("/listings/:id", async (req: AuthedRequest, res) => {
  const shop = await getOwnerShop(req.user!.id);
  if (!shop) {
    res.status(404).json({ error: "Shop profile not found" });
    return;
  }

  const listingId = String(req.params.id);
  const existing = await prisma.listing.findUnique({
    where: { id: listingId },
    include: { _count: { select: { orders: true } } }
  });
  if (!existing || existing.shopId !== shop.id) {
    res.status(404).json({ error: "Listing not found" });
    return;
  }

  if (existing._count.orders > 0) {
    await prisma.listing.update({
      where: { id: existing.id },
      data: { isActive: false }
    });
    broadcastEvent("LISTING_UPDATED", existing.id);
    res.json({ archived: true });
    return;
  }

  await prisma.listing.delete({ where: { id: existing.id } });
  broadcastEvent("LISTING_UPDATED", existing.id);
  res.json({ deleted: true });
});

router.post("/verify/lookup", async (req: AuthedRequest, res) => {
  await markExpiredNoShows();
  const shop = await getOwnerShop(req.user!.id);
  if (!shop) {
    res.status(404).json({ error: "Shop profile not found" });
    return;
  }

  const code = typeof req.body?.code === "string" ? req.body.code.trim().toUpperCase() : "";
  if (code.length < 4) {
    res.status(400).json({ error: "Enter a valid pickup code" });
    return;
  }

  const order = await prisma.order.findUnique({
    where: { pickupCode: code },
    include: {
      customer: { select: { fullName: true, email: true, phone: true } },
      listing: { select: { title: true, isSurpriseBag: true, isVeg: true } }
    }
  });

  if (!order) {
    res.status(404).json({ error: "No order found for this pickup code" });
    return;
  }

  if (order.shopId !== shop.id) {
    res.status(403).json({ error: "This pickup code belongs to a different shop" });
    return;
  }

  res.json({ order });
});

router.post("/verify", async (req: AuthedRequest, res) => {
  const shop = await getOwnerShop(req.user!.id);
  if (!shop) {
    res.status(404).json({ error: "Shop profile not found" });
    return;
  }

  const code = typeof req.body?.code === "string" ? req.body.code : "";
  if (!code.trim()) {
    res.status(400).json({ error: "Pickup code is required" });
    return;
  }

  try {
    const order = await verifyPickupCodeAtomic(shop.id, req.user!.id, code);
    broadcastEvent("ORDER_UPDATED", order.id);
    res.json({ order });
  } catch (err) {
    if (err instanceof VerifyError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Could not verify pickup code" });
  }
});

export default router;
