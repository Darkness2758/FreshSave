import { Router } from "express";
import { prisma } from "../db.js";
import { formatListingDto } from "../utils.js";
import { markExpiredNoShows } from "../services/noShow.js";

const router = Router();

router.get("/stats/public", async (_req, res) => {
  await markExpiredNoShows();
  const now = new Date();

  const [rescuedAgg, activeListings, approvedShops] = await Promise.all([
    prisma.order.aggregate({
      where: { status: "PICKED_UP" },
      _sum: { quantity: true, originalTotalPaise: true, totalAmountPaise: true }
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
    prisma.shop.count({ where: { status: "APPROVED" } })
  ]);

  const mealsSaved = rescuedAgg._sum.quantity ?? 0;
  const savedPaise =
    (rescuedAgg._sum.originalTotalPaise ?? 0) - (rescuedAgg._sum.totalAmountPaise ?? 0);

  res.json({
    mealsSaved,
    savedPaise: Math.max(0, savedPaise),
    activeListings,
    approvedShops,
    neighborhood: "Ballygunge, Kolkata"
  });
});

router.get("/", async (req, res) => {
  const now = new Date();
  const category = typeof req.query.category === "string" ? req.query.category : "";
  const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";
  const vegOnly = req.query.vegOnly === "true";
  const surpriseOnly = req.query.surpriseOnly === "true";
  const excludeAllergen =
    typeof req.query.excludeAllergen === "string" ? req.query.excludeAllergen.trim() : "";
  const sort = typeof req.query.sort === "string" ? req.query.sort : "endingSoon";

  const rows = await prisma.listing.findMany({
    where: {
      isActive: true,
      pickupEnd: { gt: now },
      useByTime: { gt: now },
      shop: { status: "APPROVED" },
      ...(category && category !== "ALL"
        ? category === "SURPRISE_BAG"
          ? { isSurpriseBag: true }
          : { category }
        : {}),
      ...(vegOnly ? { isVeg: true } : {}),
      ...(surpriseOnly ? { isSurpriseBag: true } : {})
    },
    include: {
      shop: {
        select: {
          id: true,
          name: true,
          category: true,
          address: true,
          neighborhood: true,
          fssaiNumber: true,
          closingTime: true
        }
      }
    },
    orderBy: { pickupEnd: "asc" }
  });

  let listings = rows.map(formatListingDto);

  if (search) {
    listings = listings.filter(
      (item) =>
        item.title.toLowerCase().includes(search) ||
        item.description.toLowerCase().includes(search) ||
        item.shop.name.toLowerCase().includes(search)
    );
  }

  if (excludeAllergen) {
    listings = listings.filter(
      (item) => !item.allergens.some((a) => a.toLowerCase() === excludeAllergen.toLowerCase())
    );
  }

  if (sort === "biggestDiscount") {
    listings.sort((a, b) => {
      const da = (a.originalPricePaise - a.discountedPricePaise) / a.originalPricePaise;
      const db = (b.originalPricePaise - b.discountedPricePaise) / b.originalPricePaise;
      return db - da;
    });
  } else if (sort === "priceLow") {
    listings.sort((a, b) => a.discountedPricePaise - b.discountedPricePaise);
  } else {
    listings.sort((a, b) => {
      const aSoldOut = a.quantityAvailable <= 0 ? 1 : 0;
      const bSoldOut = b.quantityAvailable <= 0 ? 1 : 0;
      if (aSoldOut !== bSoldOut) return aSoldOut - bSoldOut;
      return a.pickupEnd.getTime() - b.pickupEnd.getTime();
    });
  }

  res.json({ listings });
});

router.get("/:id", async (req, res) => {
  const listing = await prisma.listing.findUnique({
    where: { id: req.params.id },
    include: {
      shop: {
        select: {
          id: true,
          name: true,
          category: true,
          description: true,
          address: true,
          neighborhood: true,
          fssaiNumber: true,
          status: true,
          closingTime: true
        }
      }
    }
  });

  if (!listing || listing.shop.status !== "APPROVED") {
    res.status(404).json({ error: "Listing not found" });
    return;
  }

  res.json({ listing: formatListingDto(listing) });
});

export default router;
