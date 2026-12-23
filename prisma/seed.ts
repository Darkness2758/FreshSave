import { PrismaClient } from "@prisma/client";
import crypto from "crypto";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function hoursFromNow(hours: number): Date {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

async function main() {
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log("Database already seeded. Skipping duplicate seed.");
    return;
  }

  const demoPassword = hashPassword("FreshSave123!");

  await prisma.user.create({
    data: {
      email: "admin@freshsave.demo",
      passwordHash: demoPassword,
      fullName: "Ananya Sen",
      phone: "+91 98300 10001",
      role: "ADMIN"
    }
  });

  const customer = await prisma.user.create({
    data: {
      email: "customer@freshsave.demo",
      passwordHash: demoPassword,
      fullName: "Rohan Chatterjee",
      phone: "+91 98300 20002",
      role: "CUSTOMER"
    }
  });

  const shopOwner1 = await prisma.user.create({
    data: {
      email: "shop@freshsave.demo",
      passwordHash: demoPassword,
      fullName: "Meera Mukherjee",
      phone: "+91 98300 30003",
      role: "SHOP"
    }
  });

  const shopOwner2 = await prisma.user.create({
    data: {
      email: "roastandcrumb@freshsave.demo",
      passwordHash: demoPassword,
      fullName: "Kabir Bose",
      phone: "+91 98300 40004",
      role: "SHOP"
    }
  });

  const shopOwner3 = await prisma.user.create({
    data: {
      email: "ballygungekitchen@freshsave.demo",
      passwordHash: demoPassword,
      fullName: "Debashish Roy",
      phone: "+91 98300 50005",
      role: "SHOP"
    }
  });

  const shop1 = await prisma.shop.create({
    data: {
      ownerId: shopOwner1.id,
      name: "Park Bakes Studio",
      category: "BAKERY",
      description: "Small-batch sourdough, laminated croissants, and artisan pastries baked fresh every morning off Gariahat Road.",
      address: "14B Fern Road, Ballygunge, Kolkata 700019",
      neighborhood: "Ballygunge, Kolkata",
      fssaiNumber: "12824019001122",
      status: "APPROVED",
      closingTime: "21:30"
    }
  });

  const shop2 = await prisma.shop.create({
    data: {
      ownerId: shopOwner2.id,
      name: "Roast & Crumb Café",
      category: "CAFE",
      description: "Specialty coffee bar and all-day kitchen serving toasted paninis, cold brew, and house cakes.",
      address: "42 Hindustan Park, Ballygunge, Kolkata 700029",
      neighborhood: "Ballygunge, Kolkata",
      fssaiNumber: "12824019002233",
      status: "APPROVED",
      closingTime: "22:00"
    }
  });

  const shop3 = await prisma.shop.create({
    data: {
      ownerId: shopOwner3.id,
      name: "Ballygunge Kitchen Co.",
      category: "RESTAURANT",
      description: "Contemporary Bengali and Kolkata street-style kitchen preparing fresh rice bowls, rolls, and homestyle curries.",
      address: "78 Rashbehari Avenue, Ballygunge, Kolkata 700029",
      neighborhood: "Ballygunge, Kolkata",
      fssaiNumber: "12824019003344",
      status: "APPROVED",
      closingTime: "22:30"
    }
  });

  const listingsData = [
    {
      shopId: shop1.id,
      title: "Evening Bakery Surprise Bag",
      description: "A curated mix of 3–4 freshly baked breads, puffs, or sweet buns left at closing. Contents vary daily.",
      category: "SURPRISE_BAG",
      isSurpriseBag: true,
      allergens: JSON.stringify(["Gluten", "Dairy"]),
      isVeg: true,
      originalPricePaise: 45000,
      discountedPricePaise: 14900,
      quantityTotal: 6,
      quantityAvailable: 5,
      pickupStart: hoursFromNow(0.25),
      pickupEnd: hoursFromNow(3),
      useByTime: hoursFromNow(14),
      imageUrl: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80"
    },
    {
      shopId: shop1.id,
      title: "Butter Croissant & Pain au Chocolat Box",
      description: "Box of 2 flaky butter croissants and 1 dark chocolate pain au chocolat baked this morning.",
      category: "BAKERY",
      isSurpriseBag: false,
      allergens: JSON.stringify(["Gluten", "Dairy", "Egg"]),
      isVeg: false,
      originalPricePaise: 36000,
      discountedPricePaise: 15900,
      quantityTotal: 4,
      quantityAvailable: 2,
      pickupStart: hoursFromNow(0.5),
      pickupEnd: hoursFromNow(2.5),
      useByTime: hoursFromNow(12),
      imageUrl: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=900&q=80"
    },
    {
      shopId: shop1.id,
      title: "Wholewheat Sourdough Loaf",
      description: "Naturally leavened 500g country loaf with crisp crust. Great for toast or garlic bread.",
      category: "BAKERY",
      isSurpriseBag: false,
      allergens: JSON.stringify(["Gluten"]),
      isVeg: true,
      originalPricePaise: 24000,
      discountedPricePaise: 9900,
      quantityTotal: 5,
      quantityAvailable: 4,
      pickupStart: hoursFromNow(0),
      pickupEnd: hoursFromNow(4),
      useByTime: hoursFromNow(24),
      imageUrl: "https://images.unsplash.com/photo-1586444248902-2f64eddc13df?auto=format&fit=crop&w=900&q=80"
    },
    {
      shopId: shop1.id,
      title: "Cinnamon Rolls (Pack of 2)",
      description: "Soft brioche-style cinnamon swirls topped with light cream cheese glaze.",
      category: "BAKERY",
      isSurpriseBag: false,
      allergens: JSON.stringify(["Gluten", "Dairy"]),
      isVeg: true,
      originalPricePaise: 26000,
      discountedPricePaise: 11000,
      quantityTotal: 3,
      quantityAvailable: 1,
      pickupStart: hoursFromNow(0),
      pickupEnd: hoursFromNow(1.2),
      useByTime: hoursFromNow(8),
      imageUrl: "https://images.unsplash.com/photo-1509365465985-25d11c17e812?auto=format&fit=crop&w=900&q=80"
    },
    {
      shopId: shop2.id,
      title: "Café Closing Surprise Bag",
      description: "Includes one savory sandwich or wrap plus a slice of today's house cake or muffin.",
      category: "SURPRISE_BAG",
      isSurpriseBag: true,
      allergens: JSON.stringify(["Gluten", "Dairy", "Soy"]),
      isVeg: true,
      originalPricePaise: 52000,
      discountedPricePaise: 17900,
      quantityTotal: 5,
      quantityAvailable: 4,
      pickupStart: hoursFromNow(0.25),
      pickupEnd: hoursFromNow(3.5),
      useByTime: hoursFromNow(10),
      imageUrl: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80"
    },
    {
      shopId: shop2.id,
      title: "Pesto Mozzarella Panini",
      description: "Grilled focaccia stuffed with basil pesto, fresh mozzarella, and roasted bell peppers.",
      category: "CAFE",
      isSurpriseBag: false,
      allergens: JSON.stringify(["Gluten", "Dairy", "Nuts"]),
      isVeg: true,
      originalPricePaise: 32000,
      discountedPricePaise: 14500,
      quantityTotal: 6,
      quantityAvailable: 5,
      pickupStart: hoursFromNow(0),
      pickupEnd: hoursFromNow(3),
      useByTime: hoursFromNow(6),
      imageUrl: "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=80"
    },
    {
      shopId: shop2.id,
      title: "Cold Brew & Almond Cake Combo",
      description: "Chilled 300ml house cold brew paired with a slice of moist toasted almond teacake.",
      category: "CAFE",
      isSurpriseBag: false,
      allergens: JSON.stringify(["Nuts", "Egg", "Dairy"]),
      isVeg: false,
      originalPricePaise: 38000,
      discountedPricePaise: 16900,
      quantityTotal: 4,
      quantityAvailable: 3,
      pickupStart: hoursFromNow(0),
      pickupEnd: hoursFromNow(4.5),
      useByTime: hoursFromNow(16),
      imageUrl: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=900&q=80"
    },
    {
      shopId: shop3.id,
      title: "Chef's Dinner Surprise Bag",
      description: "A generous homestyle dinner box with fragrant rice or flatbread, one curry, and a side salad.",
      category: "SURPRISE_BAG",
      isSurpriseBag: true,
      allergens: JSON.stringify(["Dairy", "Mustard"]),
      isVeg: true,
      originalPricePaise: 48000,
      discountedPricePaise: 16500,
      quantityTotal: 8,
      quantityAvailable: 6,
      pickupStart: hoursFromNow(0.5),
      pickupEnd: hoursFromNow(4),
      useByTime: hoursFromNow(9),
      imageUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=900&q=80"
    },
    {
      shopId: shop3.id,
      title: "Kolkata Chicken Kathi Roll Duo",
      description: "Two flaky paratha rolls filled with spiced grilled chicken, crunchy onion, and lime.",
      category: "RESTAURANT",
      isSurpriseBag: false,
      allergens: JSON.stringify(["Gluten", "Egg"]),
      isVeg: false,
      originalPricePaise: 34000,
      discountedPricePaise: 15500,
      quantityTotal: 5,
      quantityAvailable: 3,
      pickupStart: hoursFromNow(0),
      pickupEnd: hoursFromNow(2.5),
      useByTime: hoursFromNow(5),
      imageUrl: "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=80"
    },
    {
      shopId: shop3.id,
      title: "Paneer Kosha & Pulao Bowl",
      description: "Slow-cooked paneer in caramelized onion gravy served over aromatic Gobindobhog pulao.",
      category: "RESTAURANT",
      isSurpriseBag: false,
      allergens: JSON.stringify(["Dairy", "Nuts"]),
      isVeg: true,
      originalPricePaise: 39000,
      discountedPricePaise: 17500,
      quantityTotal: 6,
      quantityAvailable: 5,
      pickupStart: hoursFromNow(0.25),
      pickupEnd: hoursFromNow(3.75),
      useByTime: hoursFromNow(7),
      imageUrl: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=900&q=80"
    }
  ];

  const createdListings = [];
  for (const data of listingsData) {
    const item = await prisma.listing.create({ data });
    createdListings.push(item);
  }

  await prisma.order.create({
    data: {
      customerId: customer.id,
      shopId: shop1.id,
      listingId: createdListings[0].id,
      quantity: 1,
      unitPricePaise: 14900,
      totalAmountPaise: 14900,
      originalTotalPaise: 45000,
      commissionPaise: 2235,
      shopEarningsPaise: 12665,
      pickupCode: "FS7K2P",
      status: "PICKED_UP",
      paymentMethod: "DEMO",
      pickupWindowStart: hoursAgo(26),
      pickupWindowEnd: hoursAgo(23),
      verifiedAt: hoursAgo(24),
      verifiedById: shopOwner1.id,
      createdAt: hoursAgo(27)
    }
  });

  await prisma.order.create({
    data: {
      customerId: customer.id,
      shopId: shop2.id,
      listingId: createdListings[4].id,
      quantity: 1,
      unitPricePaise: 17900,
      totalAmountPaise: 17900,
      originalTotalPaise: 52000,
      commissionPaise: 2685,
      shopEarningsPaise: 15215,
      pickupCode: "FS9M4W",
      status: "PICKED_UP",
      paymentMethod: "DEMO",
      pickupWindowStart: hoursAgo(5),
      pickupWindowEnd: hoursAgo(2),
      verifiedAt: hoursAgo(3),
      verifiedById: shopOwner2.id,
      createdAt: hoursAgo(6)
    }
  });

  await prisma.auditLog.create({
    data: {
      actorId: shopOwner1.id,
      action: "SEED_INITIALIZED",
      entityType: "SYSTEM",
      entityId: "freshsave-local",
      metadata: JSON.stringify({ shops: 3, listings: createdListings.length })
    }
  });

  console.log("Seeded FreshSave database: 3 shops, 10 listings, 3 demo accounts, 2 historical orders.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
