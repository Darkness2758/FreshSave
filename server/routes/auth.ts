import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { hashPassword, isValidFssai, verifyPassword } from "../utils.js";
import { requireAuth, signToken, type AuthedRequest, type UserRole } from "../auth.js";
import { broadcastEvent } from "../realtime.js";

const router = Router();

const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  fullName: z.string().min(2).max(80),
  phone: z.string().max(20).optional().default(""),
  role: z.enum(["CUSTOMER", "SHOP"]).default("CUSTOMER"),
  shop: z
    .object({
      name: z.string().min(2).max(100),
      category: z.enum(["BAKERY", "CAFE", "RESTAURANT", "SWEET_SHOP"]),
      description: z.string().max(500).optional().default(""),
      address: z.string().min(5).max(200),
      neighborhood: z.string().max(100).optional().default("Ballygunge, Kolkata"),
      fssaiNumber: z.string(),
      closingTime: z.string().max(10).optional().default("22:00")
    })
    .optional()
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

router.post("/signup", async (req, res) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid signup data" });
    return;
  }

  const { email, password, fullName, phone, role, shop } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    res.status(409).json({ error: "An account with this email already exists" });
    return;
  }

  if (role === "SHOP") {
    if (!shop) {
      res.status(400).json({ error: "Shop details are required for shop registration" });
      return;
    }
    const cleanFssai = shop.fssaiNumber.trim();
    if (!isValidFssai(cleanFssai)) {
      res.status(400).json({ error: "FSSAI registration/licence number must be exactly 14 digits" });
      return;
    }
    const existingFssai = await prisma.shop.findUnique({ where: { fssaiNumber: cleanFssai } });
    if (existingFssai) {
      res.status(409).json({ error: "A shop with this FSSAI number is already registered" });
      return;
    }
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash: hashPassword(password),
          fullName: fullName.trim(),
          phone: phone.trim(),
          role
        }
      });

      let createdShop = null;
      if (role === "SHOP" && shop) {
        createdShop = await tx.shop.create({
          data: {
            ownerId: user.id,
            name: shop.name.trim(),
            category: shop.category,
            description: shop.description.trim(),
            address: shop.address.trim(),
            neighborhood: shop.neighborhood.trim() || "Ballygunge, Kolkata",
            fssaiNumber: shop.fssaiNumber.trim(),
            status: "PENDING",
            closingTime: shop.closingTime.trim() || "22:00"
          }
        });

        await tx.auditLog.create({
          data: {
            actorId: user.id,
            action: "SHOP_REGISTERED",
            entityType: "SHOP",
            entityId: createdShop.id,
            metadata: JSON.stringify({ fssaiNumber: createdShop.fssaiNumber, name: createdShop.name })
          }
        });
      }

      return { user, shop: createdShop };
    });

    if (created.shop) {
      broadcastEvent("SHOP_UPDATED", created.shop.id);
    }

    const token = signToken(created.user.id, created.user.role as UserRole);
    res.status(201).json({
      token,
      user: {
        id: created.user.id,
        email: created.user.email,
        fullName: created.user.fullName,
        phone: created.user.phone,
        role: created.user.role,
        shop: created.shop
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not create account" });
  }
});

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please enter a valid email and password" });
    return;
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: { shop: true }
  });

  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const token = signToken(user.id, user.role as UserRole);
  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      shop: user.shop
    }
  });
});

router.get("/me", requireAuth, async (req: AuthedRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      role: true,
      shop: true
    }
  });

  if (!user) {
    res.status(404).json({ error: "Account not found" });
    return;
  }

  res.json({ user });
});

export default router;
