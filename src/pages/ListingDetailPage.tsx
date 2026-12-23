import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag
} from "lucide-react";
import { apiRequest } from "../lib/api";
import type { Listing, Order } from "../lib/types";
import {
  categoryLabel,
  discountPercent,
  formatDateTime,
  formatINR,
  formatPickupWindow
} from "../lib/format";
import { useCountdown } from "../lib/useCountdown";
import { useAuth } from "../context/AuthContext";
import { ErrorBanner } from "../components/UiStates";
import { useRealtime } from "../lib/useRealtime";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80";

export function ListingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [quantity, setQuantity] = useState(1);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [reserving, setReserving] = useState(false);
  const [reserveError, setReserveError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const loadListing = useCallback(async () => {
    if (!id) return;
    try {
      setError(null);
      const res = await apiRequest<{ listing: Listing }>(`/api/listings/${id}`);
      setListing(res.listing);
      setQuantity((q) => Math.max(1, Math.min(q, Math.max(1, res.listing.quantityAvailable))));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load listing");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadListing();
  }, [loadListing]);

  useRealtime((event) => {
    if (event.type === "LISTING_UPDATED" && (!event.entityId || event.entityId === id)) {
      loadListing();
    }
  });

  const countdown = useCountdown(listing?.pickupEnd ?? new Date().toISOString());

  const handleOpenReserve = () => {
    setReserveError(null);
    if (!user) {
      navigate("/login", { state: { from: `/listings/${id}` } });
      return;
    }
    if (user.role !== "CUSTOMER") {
      setReserveError("Only customer accounts can reserve food listings.");
      return;
    }
    setCheckoutOpen(true);
  };

  const handleConfirmReservation = async () => {
    if (!listing) return;
    setReserving(true);
    setReserveError(null);
    try {
      const res = await apiRequest<{ order: Order }>("/api/orders/reserve", {
        method: "POST",
        body: JSON.stringify({ listingId: listing.id, quantity })
      });
      setConfirmedOrder(res.order);
      setCheckoutOpen(false);
      await loadListing();
    } catch (err) {
      setReserveError(err instanceof Error ? err.message : "Reservation failed");
      await loadListing();
    } finally {
      setReserving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="h-96 animate-pulse rounded-3xl bg-[#EFE8DC]" />
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <ErrorBanner message={error ?? "Listing not found"} onRetry={loadListing} />
        <Link
          to="/"
          className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#1B4332] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to live listings
        </Link>
      </div>
    );
  }

  const off = discountPercent(listing.originalPricePaise, listing.discountedPricePaise);
  const soldOut = listing.quantityAvailable <= 0;
  const expired = countdown.expired || new Date(listing.useByTime).getTime() <= Date.now();
  const canReserve = listing.isActive && !soldOut && !expired;
  const totalPaise = listing.discountedPricePaise * quantity;
  const savedPaise = (listing.originalPricePaise - listing.discountedPricePaise) * quantity;

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6">
      <Link
        to="/"
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B4332] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to browse
      </Link>

      {confirmedOrder && (
        <div className="mb-6 rounded-3xl border border-emerald-200 bg-emerald-50 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
              <div>
                <h2 className="font-display text-xl font-extrabold text-emerald-950">
                  Reservation confirmed!
                </h2>
                <p className="mt-1 text-sm text-emerald-900">
                  Show this one-time pickup code at {confirmedOrder.shop?.name}. Demo payment of{" "}
                  <strong>{formatINR(confirmedOrder.totalAmountPaise)}</strong> recorded.
                </p>
              </div>
            </div>
            <div className="rounded-2xl border-2 border-dashed border-emerald-400 bg-white px-5 py-3 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                Pickup code
              </p>
              <p className="mt-0.5 font-mono text-2xl font-extrabold tracking-widest text-[#1B4332]">
                {confirmedOrder.pickupCode}
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              to="/orders"
              className="rounded-xl bg-[#1B4332] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2D6A4F]"
            >
              View in My Orders
            </Link>
            <Link
              to="/"
              className="rounded-xl border border-emerald-300 bg-white px-4 py-2 text-sm font-semibold text-emerald-900"
            >
              Browse more bags
            </Link>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="relative overflow-hidden rounded-3xl border border-[#E5DDD0] bg-white">
            <img
              src={listing.imageUrl || FALLBACK_IMAGE}
              alt={listing.title}
              className="h-72 w-full object-cover sm:h-96"
            />
            <div className="absolute left-4 top-4 flex flex-wrap gap-2">
              {listing.isSurpriseBag && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B4332] px-3 py-1 text-xs font-semibold text-white">
                  <ShoppingBag className="h-3.5 w-3.5" />
                  Surprise Bag
                </span>
              )}
              <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-[#1B4332] shadow-sm">
                {off}% off
              </span>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-[#E5DDD0] bg-white p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#1B4332]">
                  {listing.shop?.name} · {categoryLabel(listing.category)}
                </p>
                <h1 className="mt-1 font-display text-2xl font-extrabold text-[#1F2421] sm:text-3xl">
                  {listing.title}
                </h1>
              </div>
              <span
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${
                  listing.isVeg
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-800"
                }`}
              >
                {listing.isVeg ? "Veg" : "Non-veg"}
              </span>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#464E49] sm:text-base">
              {listing.description || "Fresh surplus prepared today and available for quick pickup before closing."}
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 border-t border-[#F0EAE0] pt-5 sm:grid-cols-2">
              <div className="rounded-xl bg-[#FAF7F2] p-3.5">
                <p className="text-xs font-semibold text-[#5A625E]">Pickup window</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-[#1F2421]">
                  <Clock className="h-4 w-4 text-[#1B4332]" />
                  {formatPickupWindow(listing.pickupStart, listing.pickupEnd)}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] p-3.5">
                <p className="text-xs font-semibold text-[#5A625E]">Use by</p>
                <p className="mt-1 text-sm font-bold text-[#1F2421]">
                  {formatDateTime(listing.useByTime)}
                </p>
              </div>
            </div>

            <div className="mt-5 border-t border-[#F0EAE0] pt-5">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-[#5A625E]">
                Allergens
              </h2>
              {listing.allergens.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {listing.allergens.map((allergen) => (
                    <span
                      key={allergen}
                      className="rounded-lg border border-amber-200 bg-[#FEF3C7] px-2.5 py-1 text-xs font-semibold text-[#92400E]"
                    >
                      Contains {allergen}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1.5 text-sm text-[#5A625E]">
                  No common allergens listed. Check with the shop at pickup if you have severe allergies.
                </p>
              )}
            </div>

            {listing.shop && (
              <div className="mt-5 rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#1F2421]">{listing.shop.name}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-[#5A625E]">
                      <MapPin className="h-4 w-4 shrink-0 text-[#1B4332]" />
                      {listing.shop.address}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E8F3EC] px-2.5 py-1 text-[11px] font-semibold text-[#1B4332]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    FSSAI Verified
                  </span>
                </div>
                <p className="mt-2 font-mono text-xs text-[#5A625E]">
                  FSSAI Lic. {listing.shop.fssaiNumber}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-3xl border border-[#E5DDD0] bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  expired
                    ? "bg-stone-100 text-stone-700"
                    : countdown.urgent
                      ? "bg-[#FEF3C7] text-[#92400E]"
                      : "bg-[#E8F3EC] text-[#1B4332]"
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                {countdown.label}
              </span>
              <span className="text-sm font-semibold text-[#5A625E]">
                {soldOut ? "Sold out" : `${listing.quantityAvailable} left`}
              </span>
            </div>

            <div className="mt-5 flex items-baseline gap-3">
              <span className="font-display text-4xl font-extrabold text-[#1B4332]">
                {formatINR(listing.discountedPricePaise)}
              </span>
              <span className="text-lg text-[#7A817D] line-through">
                {formatINR(listing.originalPricePaise)}
              </span>
            </div>
            <p className="mt-1 text-sm font-medium text-emerald-800">
              You save {formatINR(listing.originalPricePaise - listing.discountedPricePaise)} per bag
            </p>

            {canReserve && (
              <div className="mt-6 flex items-center justify-between rounded-2xl border border-[#E5DDD0] bg-[#FAF7F2] px-4 py-3">
                <span className="text-sm font-semibold text-[#1F2421]">Quantity</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D8CEBE] bg-white text-[#1F2421] disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-6 text-center font-display text-lg font-bold">{quantity}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={quantity >= listing.quantityAvailable}
                    onClick={() =>
                      setQuantity((q) => Math.min(listing.quantityAvailable, q + 1))
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D8CEBE] bg-white text-[#1F2421] disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            <div className="mt-5 space-y-2 border-t border-[#F0EAE0] pt-4 text-sm">
              <div className="flex justify-between">
                <span className="text-[#5A625E]">Subtotal ({quantity})</span>
                <span className="font-bold text-[#1F2421]">{formatINR(totalPaise)}</span>
              </div>
              <div className="flex justify-between text-emerald-800">
                <span>Your savings</span>
                <span className="font-semibold">−{formatINR(savedPaise)}</span>
              </div>
            </div>

            {reserveError && (
              <div className="mt-4">
                <ErrorBanner message={reserveError} />
              </div>
            )}

            <button
              type="button"
              disabled={!canReserve}
              onClick={handleOpenReserve}
              className="mt-5 h-12 w-full rounded-xl bg-[#1B4332] text-sm font-bold text-white transition hover:bg-[#2D6A4F] disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-600"
            >
              {soldOut
                ? "Sold out"
                : expired
                  ? "Pickup window expired"
                  : !listing.isActive
                    ? "Currently paused"
                    : user
                      ? `Reserve for ${formatINR(totalPaise)}`
                      : "Sign in to reserve"}
            </button>

            <div className="mt-4 flex items-start gap-2 rounded-xl bg-[#FEF3C7]/60 px-3.5 py-2.5 text-xs text-[#92400E]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>Demo payment only.</strong> No real card, bank, or UPI details are
                collected. Unclaimed orders become no-shows after the pickup window ends.
              </span>
            </div>
          </div>
        </div>
      </div>

      {checkoutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
            <span className="inline-flex items-center rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-[#92400E]">
              Demo payment
            </span>
            <h2 className="mt-3 font-display text-2xl font-extrabold text-[#1F2421]">
              Confirm your reservation
            </h2>
            <p className="mt-1 text-sm text-[#5A625E]">
              This simulated checkout reserves your food immediately and generates a unique
              one-time pickup code. No real money is charged.
            </p>

            <div className="mt-5 space-y-2 rounded-2xl bg-[#FAF7F2] p-4 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-[#5A625E]">Item</span>
                <span className="text-right font-semibold text-[#1F2421]">{listing.title}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5A625E]">Quantity</span>
                <span className="font-semibold">{quantity}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5A625E]">Pickup window</span>
                <span className="font-semibold">
                  {formatPickupWindow(listing.pickupStart, listing.pickupEnd)}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-t border-[#E5DDD0] pt-2 text-base">
                <span className="font-bold">Demo total</span>
                <span className="font-display font-extrabold text-[#1B4332]">
                  {formatINR(totalPaise)}
                </span>
              </div>
            </div>

            {reserveError && (
              <div className="mt-4">
                <ErrorBanner message={reserveError} />
              </div>
            )}

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={reserving}
                onClick={() => setCheckoutOpen(false)}
                className="h-11 rounded-xl border border-[#D8CEBE] bg-white text-sm font-semibold text-[#1F2421]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reserving}
                onClick={handleConfirmReservation}
                className="h-11 rounded-xl bg-[#1B4332] text-sm font-bold text-white hover:bg-[#2D6A4F] disabled:opacity-60"
              >
                {reserving ? "Reserving..." : "Complete demo payment"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
