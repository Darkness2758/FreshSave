import { Link } from "react-router-dom";
import { Clock, ShoppingBag } from "lucide-react";
import type { Listing } from "../lib/types";
import { categoryLabel, discountPercent, formatINR, formatPickupWindow } from "../lib/format";
import { useCountdown } from "../lib/useCountdown";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80";

export function ListingCard({ listing }: { listing: Listing }) {
  const countdown = useCountdown(listing.pickupEnd);
  const off = discountPercent(listing.originalPricePaise, listing.discountedPricePaise);
  const soldOut = listing.quantityAvailable <= 0;
  const unavailable = soldOut || countdown.expired || !listing.isActive;
  const stockPercent =
    listing.quantityTotal > 0
      ? Math.max(4, Math.min(100, Math.round((listing.quantityAvailable / listing.quantityTotal) * 100)))
      : 0;

  return (
    <Link
      to={`/listings/${listing.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white p-2.5 transition hover:-translate-y-0.5 hover:border-[#1B4332]/40 hover:shadow-lg"
    >
      <div className="relative h-40 w-full overflow-hidden rounded-xl bg-[#EFE8DC]">
        <img
          src={listing.imageUrl || FALLBACK_IMAGE}
          alt={listing.title}
          loading="lazy"
          className={`h-full w-full object-cover transition duration-300 group-hover:scale-105 ${
            unavailable ? "grayscale-[40%] opacity-80" : ""
          }`}
        />

        <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
          <span className="rounded-md bg-[#1B4332] px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">
            −{off}%
          </span>
          {listing.isSurpriseBag && (
            <span className="inline-flex items-center gap-1 rounded-md bg-white/95 px-2 py-0.5 text-[11px] font-bold text-[#1B4332] shadow-sm">
              <ShoppingBag className="h-3 w-3" />
              Bag
            </span>
          )}
        </div>

        <span
          className={`absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-bold shadow-sm ${
            listing.isVeg ? "text-emerald-800" : "text-rose-800"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${listing.isVeg ? "bg-emerald-600" : "bg-rose-600"}`}
          />
          {listing.isVeg ? "Veg" : "Non-veg"}
        </span>

        {!soldOut && (
          <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between">
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold shadow-sm ${
                countdown.urgent
                  ? "bg-[#FEF3C7] text-[#92400E]"
                  : "bg-[#1F2421]/85 text-white"
              }`}
            >
              <Clock className="h-3 w-3" />
              {countdown.label}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col px-1.5 pb-1 pt-3">
        <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-[#5A625E]">
          {listing.shop?.name ?? "Local Shop"} · {categoryLabel(listing.category)}
        </p>

        <h3 className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-[#1F2421] group-hover:text-[#1B4332]">
          {listing.title}
        </h3>

        <p className="mt-1.5 text-[11px] text-[#5A625E]">
          Pickup {formatPickupWindow(listing.pickupStart, listing.pickupEnd)}
        </p>

        <div className="mt-2.5">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className={listing.quantityAvailable <= 2 ? "text-[#92400E]" : "text-[#5A625E]"}>
              {soldOut ? "Sold out" : `${listing.quantityAvailable} left of ${listing.quantityTotal}`}
            </span>
            {listing.allergens.length > 0 && (
              <span className="truncate pl-2 text-[10px] font-medium text-[#7A817D]">
                {listing.allergens.slice(0, 2).join(", ")}
              </span>
            )}
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#EFE8DC]">
            <div
              className={`h-full rounded-full transition-all ${
                soldOut
                  ? "bg-stone-300"
                  : listing.quantityAvailable <= 2
                    ? "bg-[#D97706]"
                    : "bg-[#1B4332]"
              }`}
              style={{ width: soldOut ? "0%" : `${stockPercent}%` }}
            />
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-3.5">
          <div className="leading-none">
            <span className="font-display text-lg font-extrabold text-[#1B4332]">
              {formatINR(listing.discountedPricePaise)}
            </span>
            <span className="ml-1.5 text-xs text-[#7A817D] line-through">
              {formatINR(listing.originalPricePaise)}
            </span>
          </div>
          <span
            className={`inline-flex h-8 items-center rounded-lg px-3 text-xs font-bold transition ${
              unavailable
                ? "bg-stone-200 text-stone-600"
                : "bg-[#1F2421] text-white group-hover:bg-[#1B4332]"
            }`}
          >
            {soldOut ? "Out" : unavailable ? "View" : "Reserve"}
          </span>
        </div>
      </div>
    </Link>
  );
}
