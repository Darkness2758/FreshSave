import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../db.js";
import { reserveListingAtomic } from "../routes/orders.js";
import { verifyPickupCodeAtomic } from "../routes/shop.js";
import { markExpiredNoShows } from "../services/noShow.js";
import { computeOrderAmounts, hashPassword } from "../utils.js";

function futureHours(hours: number): Date {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

function pastHours(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

async function createTestFixture(tag: string) {
  const unique = `${tag}-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const customer = await prisma.user.create({
    data: {
      email: `cust-${unique}@test.local`,
      passwordHash: hashPassword("TestPass123!"),
      fullName: "Test Customer",
      role: "CUSTOMER"
    }
  });

  const shopOwner = await prisma.user.create({
    data: {
      email: `shop-${unique}@test.local`,
      passwordHash: hashPassword("TestPass123!"),
      fullName: "Test Owner",
      role: "SHOP"
    }
  });

  const otherOwner = await prisma.user.create({
    data: {
      email: `other-${unique}@test.local`,
      passwordHash: hashPassword("TestPass123!"),
      fullName: "Other Owner",
      role: "SHOP"
    }
  });

  const fssaiA = String(10000000000000 + Math.floor(Math.random() * 8999999999999));
  const fssaiB = String(20000000000000 + Math.floor(Math.random() * 8999999999999));

  const shop = await prisma.shop.create({
    data: {
      ownerId: shopOwner.id,
      name: `Shop ${unique}`,
      category: "BAKERY",
      address: "10 Ballygunge Place, Kolkata",
      fssaiNumber: fssaiA,
      status: "APPROVED"
    }
  });

  const otherShop = await prisma.shop.create({
    data: {
      ownerId: otherOwner.id,
      name: `Other ${unique}`,
      category: "CAFE",
      address: "20 Hindustan Park, Kolkata",
      fssaiNumber: fssaiB,
      status: "APPROVED"
    }
  });

  const cleanup = async () => {
    await prisma.auditLog.deleteMany({ where: { actorId: { in: [customer.id, shopOwner.id, otherOwner.id] } } });
    await prisma.order.deleteMany({ where: { customerId: customer.id } });
    await prisma.listing.deleteMany({ where: { shopId: { in: [shop.id, otherShop.id] } } });
    await prisma.shop.deleteMany({ where: { id: { in: [shop.id, otherShop.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [customer.id, shopOwner.id, otherOwner.id] } } });
  };

  return { customer, shopOwner, otherOwner, shop, otherShop, cleanup };
}

test("commission math uses exact 15% integer paise", () => {
  const amounts = computeOrderAmounts(40000, 15000, 2);
  assert.equal(amounts.totalAmountPaise, 30000);
  assert.equal(amounts.originalTotalPaise, 80000);
  assert.equal(amounts.commissionPaise, 4500);
  assert.equal(amounts.shopEarningsPaise, 25500);
});

test("simultaneous reservations never make stock negative", async () => {
  const fx = await createTestFixture("concurrency");
  try {
    const listing = await prisma.listing.create({
      data: {
        shopId: fx.shop.id,
        title: "Last Surprise Bag",
        category: "SURPRISE_BAG",
        isSurpriseBag: true,
        originalPricePaise: 40000,
        discountedPricePaise: 15000,
        quantityTotal: 1,
        quantityAvailable: 1,
        pickupStart: futureHours(0),
        pickupEnd: futureHours(2),
        useByTime: futureHours(6)
      }
    });

    const attempts = await Promise.allSettled([
      reserveListingAtomic(fx.customer.id, listing.id, 1),
      reserveListingAtomic(fx.customer.id, listing.id, 1),
      reserveListingAtomic(fx.customer.id, listing.id, 1)
    ]);

    const succeeded = attempts.filter((r) => r.status === "fulfilled");
    const failed = attempts.filter((r) => r.status === "rejected");
    assert.equal(succeeded.length, 1);
    assert.equal(failed.length, 2);

    const refreshed = await prisma.listing.findUnique({ where: { id: listing.id } });
    assert.equal(refreshed?.quantityAvailable, 0);
  } finally {
    await fx.cleanup();
  }
});

test("expired listing cannot be reserved", async () => {
  const fx = await createTestFixture("expired");
  try {
    const listing = await prisma.listing.create({
      data: {
        shopId: fx.shop.id,
        title: "Expired Croissant",
        category: "BAKERY",
        originalPricePaise: 25000,
        discountedPricePaise: 10000,
        quantityTotal: 3,
        quantityAvailable: 3,
        pickupStart: pastHours(3),
        pickupEnd: pastHours(1),
        useByTime: futureHours(2)
      }
    });

    await assert.rejects(() => reserveListingAtomic(fx.customer.id, listing.id, 1), /expired/i);
  } finally {
    await fx.cleanup();
  }
});

test("unapproved shop listing cannot be reserved", async () => {
  const fx = await createTestFixture("unapproved");
  try {
    await prisma.shop.update({ where: { id: fx.shop.id }, data: { status: "PENDING" } });
    const listing = await prisma.listing.create({
      data: {
        shopId: fx.shop.id,
        title: "Draft Loaf",
        category: "BAKERY",
        originalPricePaise: 25000,
        discountedPricePaise: 10000,
        quantityTotal: 2,
        quantityAvailable: 2,
        pickupStart: futureHours(0),
        pickupEnd: futureHours(2),
        useByTime: futureHours(8)
      }
    });

    await assert.rejects(() => reserveListingAtomic(fx.customer.id, listing.id, 1), /not approved/i);
  } finally {
    await fx.cleanup();
  }
});

test("pickup code works strictly once and cannot be used by another shop", async () => {
  const fx = await createTestFixture("verify");
  try {
    const listing = await prisma.listing.create({
      data: {
        shopId: fx.shop.id,
        title: "Sourdough Bag",
        category: "BAKERY",
        originalPricePaise: 30000,
        discountedPricePaise: 12000,
        quantityTotal: 2,
        quantityAvailable: 2,
        pickupStart: futureHours(0),
        pickupEnd: futureHours(2),
        useByTime: futureHours(8)
      }
    });

    const order = await reserveListingAtomic(fx.customer.id, listing.id, 1);

    await assert.rejects(
      () => verifyPickupCodeAtomic(fx.otherShop.id, fx.otherOwner.id, order.pickupCode),
      /another shop/i
    );

    const verified = await verifyPickupCodeAtomic(fx.shop.id, fx.shopOwner.id, order.pickupCode);
    assert.equal(verified.status, "PICKED_UP");
    assert.ok(verified.verifiedAt);

    await assert.rejects(
      () => verifyPickupCodeAtomic(fx.shop.id, fx.shopOwner.id, order.pickupCode),
      /already been redeemed/i
    );
  } finally {
    await fx.cleanup();
  }
});

test("unclaimed order past pickup window is marked NO_SHOW", async () => {
  const fx = await createTestFixture("noshow");
  try {
    const listing = await prisma.listing.create({
      data: {
        shopId: fx.shop.id,
        title: "Late Evening Wrap",
        category: "CAFE",
        originalPricePaise: 28000,
        discountedPricePaise: 12000,
        quantityTotal: 2,
        quantityAvailable: 1,
        pickupStart: pastHours(4),
        pickupEnd: pastHours(1),
        useByTime: futureHours(2)
      }
    });

    const order = await prisma.order.create({
      data: {
        customerId: fx.customer.id,
        shopId: fx.shop.id,
        listingId: listing.id,
        quantity: 1,
        unitPricePaise: 12000,
        totalAmountPaise: 12000,
        originalTotalPaise: 28000,
        commissionPaise: 1800,
        shopEarningsPaise: 10200,
        pickupCode: `NS${Math.floor(1000 + Math.random() * 8999)}`,
        status: "RESERVED",
        paymentMethod: "DEMO",
        pickupWindowStart: pastHours(4),
        pickupWindowEnd: pastHours(1)
      }
    });

    await markExpiredNoShows();

    const refreshed = await prisma.order.findUnique({ where: { id: order.id } });
    assert.equal(refreshed?.status, "NO_SHOW");
  } finally {
    await fx.cleanup();
  }
});
