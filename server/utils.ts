import crypto from "crypto";
import { env } from "./env.js";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function generatePickupCode(): string {
  const bytes = crypto.randomBytes(6);
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return code;
}

export function computeOrderAmounts(
  originalPricePaise: number,
  discountedPricePaise: number,
  quantity: number,
  commissionRate: number = env.commissionRate
) {
  const totalAmountPaise = discountedPricePaise * quantity;
  const originalTotalPaise = originalPricePaise * quantity;
  const commissionPaise = Math.round(totalAmountPaise * commissionRate);
  const shopEarningsPaise = totalAmountPaise - commissionPaise;
  return {
    totalAmountPaise,
    originalTotalPaise,
    commissionPaise,
    shopEarningsPaise
  };
}

export function parseAllergens(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function isValidFssai(value: string): boolean {
  return /^\d{14}$/.test(value.trim());
}

export function formatListingDto<T extends { allergens: string }>(listing: T) {
  return {
    ...listing,
    allergens: parseAllergens(listing.allergens)
  };
}

export function safeErrorMessage(err: unknown, fallback = "Something went wrong"): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}
