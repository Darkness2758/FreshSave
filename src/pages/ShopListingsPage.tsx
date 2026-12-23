import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Edit3, Plus, Power, Trash2 } from "lucide-react";
import { apiRequest } from "../lib/api";
import type { Listing, Shop } from "../lib/types";
import { categoryLabel, formatINR, formatPickupWindow } from "../lib/format";
import { EmptyState, ErrorBanner, StatusBadge } from "../components/UiStates";
import { useRealtime } from "../lib/useRealtime";

export function ShopListingsPage() {
  const [shop, setShop] = useState<Shop | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadListings = useCallback(async () => {
    try {
      setError(null);
      const res = await apiRequest<{ shop: Shop; listings: Listing[] }>("/api/shop/listings");
      setShop(res.shop);
      setListings(res.listings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load listings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  useRealtime((event) => {
    if (event.type === "LISTING_UPDATED" || event.type === "SHOP_UPDATED") {
      loadListings();
    }
  });

  const handleToggleActive = async (listing: Listing) => {
    setBusyId(listing.id);
    try {
      await apiRequest(`/api/shop/listings/${listing.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !listing.isActive })
      });
      await loadListings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update listing");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (listing: Listing) => {
    if (!confirm(`Remove "${listing.title}"? If orders exist, it will be paused instead.`)) {
      return;
    }
    setBusyId(listing.id);
    try {
      await apiRequest(`/api/shop/listings/${listing.id}`, { method: "DELETE" });
      await loadListings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove listing");
    } finally {
      setBusyId(null);
    }
  };

  const isApproved = shop?.status === "APPROVED";

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-[#1F2421]">Shop Listings</h1>
          <p className="mt-1 text-sm text-[#5A625E]">
            Publish surplus bags, edit pricing or pickup windows, and pause sold items.
          </p>
        </div>
        {isApproved ? (
          <Link
            to="/shop/listings/new"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1B4332] px-4 text-sm font-semibold text-white hover:bg-[#2D6A4F]"
          >
            <Plus className="h-4 w-4" />
            New listing
          </Link>
        ) : (
          <span className="rounded-xl bg-[#FEF3C7] px-3.5 py-2 text-xs font-semibold text-[#92400E]">
            Approval required to publish
          </span>
        )}
      </div>

      {error && (
        <div className="mt-5">
          <ErrorBanner message={error} onRetry={loadListings} />
        </div>
      )}

      {loading ? (
        <div className="mt-6 space-y-3">
          <div className="h-24 animate-pulse rounded-2xl bg-[#EFE8DC]" />
          <div className="h-24 animate-pulse rounded-2xl bg-[#EFE8DC]" />
        </div>
      ) : listings.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title={isApproved ? "No listings yet" : "Shop pending approval"}
            description={
              isApproved
                ? "Create your first surprise bag or surplus item to start reaching nearby customers."
                : "Once an admin approves your FSSAI details, you can create and publish live listings."
            }
            action={
              isApproved ? (
                <Link
                  to="/shop/listings/new"
                  className="rounded-xl bg-[#1B4332] px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Create listing
                </Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {listings.map((listing) => {
            const expired = new Date(listing.pickupEnd).getTime() <= Date.now();
            const soldOut = listing.quantityAvailable <= 0;
            const status = !listing.isActive
              ? "INACTIVE"
              : expired
                ? "EXPIRED"
                : soldOut
                  ? "SOLD_OUT"
                  : "APPROVED";

            return (
              <div
                key={listing.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E5DDD0] bg-white p-4 sm:flex-row sm:items-center sm:p-5"
              >
                <div className="flex items-start gap-4">
                  <img
                    src={
                      listing.imageUrl ||
                      "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=300&q=70"
                    }
                    alt={listing.title}
                    className="h-16 w-16 shrink-0 rounded-xl object-cover"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-[#1F2421]">
                        {listing.title}
                      </h3>
                      <StatusBadge status={status} />
                    </div>
                    <p className="mt-0.5 text-xs text-[#5A625E]">
                      {categoryLabel(listing.category)} · Pickup{" "}
                      {formatPickupWindow(listing.pickupStart, listing.pickupEnd)}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#1B4332]">
                      {formatINR(listing.discountedPricePaise)}{" "}
                      <span className="font-normal text-[#7A817D] line-through">
                        {formatINR(listing.originalPricePaise)}
                      </span>{" "}
                      <span className="ml-2 text-xs font-medium text-[#5A625E]">
                        {listing.quantityAvailable} / {listing.quantityTotal} available
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === listing.id || (!listing.isActive && !isApproved)}
                    onClick={() => handleToggleActive(listing)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D8CEBE] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#1F2421] hover:bg-[#F2ECE1] disabled:opacity-50"
                  >
                    <Power className="h-3.5 w-3.5" />
                    {listing.isActive ? "Pause" : "Publish"}
                  </button>
                  <Link
                    to={`/shop/listings/${listing.id}/edit`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D8CEBE] bg-white px-3 text-xs font-semibold text-[#1B4332] hover:bg-[#E8F3EC]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Link>
                  <button
                    type="button"
                    disabled={busyId === listing.id}
                    onClick={() => handleDelete(listing)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
