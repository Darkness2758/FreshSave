import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ChevronRight,
  Clock,
  Coffee,
  Croissant,
  KeyRound,
  Leaf,
  Percent,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  UtensilsCrossed,
  Zap
} from "lucide-react";
import { apiRequest } from "../lib/api";
import type { Listing, PublicStats } from "../lib/types";
import { ALLERGEN_OPTIONS, formatINR } from "../lib/format";
import { ListingCard } from "../components/ListingCard";
import { EmptyState, ErrorBanner, LoadingCards } from "../components/UiStates";
import { useRealtime } from "../lib/useRealtime";

const SIDEBAR_ITEMS = [
  { key: "ALL", label: "All Rescue Food", icon: Sparkles },
  { key: "SURPRISE_BAG", label: "Surprise Bags", icon: ShoppingBag },
  { key: "BAKERY", label: "Artisan Bakery", icon: Croissant },
  { key: "CAFE", label: "Café & Coffee", icon: Coffee },
  { key: "RESTAURANT", label: "Kolkata Meals", icon: UtensilsCrossed }
];

const FEATURED_TILES = [
  {
    key: "SURPRISE_BAG",
    label: "Surprise Bags",
    sub: "Up to 70% off",
    img: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=600&q=80"
  },
  {
    key: "BAKERY",
    label: "Fresh Bakery",
    sub: "Breads & pastries",
    img: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=600&q=80"
  },
  {
    key: "CAFE",
    label: "Café & Brews",
    sub: "Paninis & cakes",
    img: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=600&q=80"
  },
  {
    key: "RESTAURANT",
    label: "Hot Kitchen",
    sub: "Rolls & rice bowls",
    img: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=600&q=80"
  },
  {
    key: "VEG",
    label: "Pure Veg Picks",
    sub: "Meat-free surplus",
    img: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=600&q=80"
  },
  {
    key: "DISCOUNT",
    label: "Biggest Drops",
    sub: "Best INR savings",
    img: "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=600&q=80"
  }
];

function useFlashClock(targetIso: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!targetIso) return { h: "00", m: "00", s: "00" };
  const diff = Math.max(0, new Date(targetIso).getTime() - now);
  const totalSec = Math.floor(diff / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    h: pad(Math.floor(totalSec / 3600)),
    m: pad(Math.floor((totalSec % 3600) / 60)),
    s: pad(totalSec % 60)
  };
}

export function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [listings, setListings] = useState<Listing[]>([]);
  const [allListings, setAllListings] = useState<Listing[]>([]);
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState(searchParams.get("category") ?? "ALL");
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [vegOnly, setVegOnly] = useState(searchParams.get("vegOnly") === "true");
  const [excludeAllergen, setExcludeAllergen] = useState("");
  const [sort, setSort] = useState("endingSoon");

  useEffect(() => {
    const nextCat = searchParams.get("category");
    const nextSearch = searchParams.get("search");
    const nextVeg = searchParams.get("vegOnly");
    if (nextCat !== null) setCategory(nextCat || "ALL");
    if (nextSearch !== null) setSearch(nextSearch);
    if (nextVeg !== null) setVegOnly(nextVeg === "true");
  }, [searchParams]);

  const fetchFeed = useCallback(async () => {
    try {
      setError(null);
      const params = new URLSearchParams();
      if (category !== "ALL") params.set("category", category);
      if (search.trim()) params.set("search", search.trim());
      if (vegOnly) params.set("vegOnly", "true");
      if (excludeAllergen) params.set("excludeAllergen", excludeAllergen);
      if (sort) params.set("sort", sort);

      const [feedRes, allRes, statsRes] = await Promise.all([
        apiRequest<{ listings: Listing[] }>(`/api/listings?${params.toString()}`),
        apiRequest<{ listings: Listing[] }>("/api/listings"),
        apiRequest<PublicStats>("/api/listings/stats/public")
      ]);
      setListings(feedRes.listings);
      setAllListings(allRes.listings);
      setStats(statsRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load live listings");
    } finally {
      setLoading(false);
    }
  }, [category, search, vegOnly, excludeAllergen, sort]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchFeed();
    }, 120);
    return () => clearTimeout(timer);
  }, [fetchFeed]);

  useRealtime((event) => {
    if (
      event.type === "LISTING_UPDATED" ||
      event.type === "ORDER_UPDATED" ||
      event.type === "SHOP_UPDATED"
    ) {
      fetchFeed();
    }
  });

  const soonestListing = useMemo(
    () => allListings.find((item) => item.quantityAvailable > 0) ?? null,
    [allListings]
  );

  const flashClock = useFlashClock(soonestListing?.pickupEnd ?? null);

  const partnerShops = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; category: string; fssaiNumber: string; count: number }
    >();
    for (const item of allListings) {
      if (!item.shop) continue;
      const existing = map.get(item.shop.id);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(item.shop.id, {
          id: item.shop.id,
          name: item.shop.name,
          category: item.shop.category,
          fssaiNumber: item.shop.fssaiNumber,
          count: 1
        });
      }
    }
    return Array.from(map.values());
  }, [allListings]);

  const applyTileFilter = (key: string) => {
    if (key === "VEG") {
      setCategory("ALL");
      setVegOnly(true);
      setSort("endingSoon");
    } else if (key === "DISCOUNT") {
      setCategory("ALL");
      setVegOnly(false);
      setSort("biggestDiscount");
    } else {
      setCategory(key);
      setVegOnly(false);
    }
    const el = document.getElementById("live-marketplace-grid");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const resetFilters = () => {
    setCategory("ALL");
    setSearch("");
    setVegOnly(false);
    setExcludeAllergen("");
    setSort("endingSoon");
    setSearchParams({});
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-5 sm:px-6">
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <aside className="hidden overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white lg:col-span-3 lg:flex lg:flex-col">
          <div className="flex-1 divide-y divide-[#F5F0E6]">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = category === item.key && !vegOnly;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setCategory(item.key);
                    setVegOnly(false);
                  }}
                  className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold transition ${
                    active
                      ? "bg-[#E8F3EC] text-[#1B4332]"
                      : "text-[#3C443F] hover:bg-[#FAF7F2]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-[#1B4332]" />
                    {item.label}
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#9AA09B]" />
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setCategory("ALL");
                setVegOnly(true);
              }}
              className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold transition ${
                vegOnly ? "bg-[#E8F3EC] text-[#1B4332]" : "text-[#3C443F] hover:bg-[#FAF7F2]"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Leaf className="h-4 w-4 text-emerald-700" />
                Veg Only Picks
              </span>
              <ChevronRight className="h-4 w-4 text-[#9AA09B]" />
            </button>
            <button
              type="button"
              onClick={() => {
                setExcludeAllergen("Nuts");
                document
                  .getElementById("live-marketplace-grid")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold transition ${
                excludeAllergen === "Nuts"
                  ? "bg-[#FEF3C7] text-[#92400E]"
                  : "text-[#3C443F] hover:bg-[#FAF7F2]"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-[#1B4332]" />
                Nut-Free Filter
              </span>
              <ChevronRight className="h-4 w-4 text-[#9AA09B]" />
            </button>
          </div>
          <div className="border-t border-[#F0EAE0] bg-[#FAF7F2] px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5A625E]">
              Live in Ballygunge
            </p>
            <p className="mt-0.5 text-sm font-bold text-[#1B4332]">
              {stats ? `${stats.activeListings} bags · ${stats.approvedShops} shops` : "Loading..."}
            </p>
          </div>
        </aside>

        <div className="relative min-h-[290px] overflow-hidden rounded-2xl border border-[#E5DDD0] bg-[#1B4332] lg:col-span-9 sm:min-h-[340px]">
          <img
            src="https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1400&q=80"
            alt="Fresh artisan bakery surplus"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#132E22]/95 via-[#1B4332]/80 to-[#1B4332]/25" />

          <div className="relative flex h-full flex-col justify-between p-6 text-white sm:p-10">
            <div className="max-w-lg">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FDE68A] backdrop-blur-sm">
                <Zap className="h-3.5 w-3.5" />
                Evening Flash Rescue · Kolkata
              </span>
              <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                Save Fresh Food Before Closing Time
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-emerald-50/90 sm:text-base">
                Bakeries, cafés & kitchens across Ballygunge list unsold food at 50–70% off.
                Reserve online with a one-time pickup code.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    document
                      .getElementById("live-marketplace-grid")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }
                  className="inline-flex h-11 items-center rounded-full bg-white px-5 text-sm font-bold text-[#1B4332] shadow-sm transition hover:bg-[#FAF7F2]"
                >
                  Browse live bags
                </button>
                <Link
                  to="/signup"
                  className="inline-flex h-11 items-center rounded-full border border-white/40 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
                >
                  List your shop
                </Link>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
              <div className="flex items-center gap-5 text-xs text-emerald-50/90">
                <div>
                  <p className="font-display text-lg font-extrabold text-white">
                    {stats ? stats.mealsSaved : "–"}
                  </p>
                  <p>Meals rescued</p>
                </div>
                <div className="h-7 w-px bg-white/20" />
                <div>
                  <p className="font-display text-lg font-extrabold text-white">
                    {stats ? formatINR(stats.savedPaise) : "–"}
                  </p>
                  <p>Saved by locals</p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#111714]/85 px-4 py-2.5 text-right backdrop-blur-sm">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#FDE68A]">
                  Next Pickup Ends In
                </p>
                <div className="mt-1 flex items-center gap-1.5 font-mono text-lg font-extrabold text-white">
                  <span className="rounded-md bg-white/15 px-2 py-0.5">{flashClock.h}</span>
                  <span>:</span>
                  <span className="rounded-md bg-white/15 px-2 py-0.5">{flashClock.m}</span>
                  <span>:</span>
                  <span className="rounded-md bg-[#D97706] px-2 py-0.5">{flashClock.s}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        {[
          { icon: ShieldCheck, label: "FSSAI Verified", sub: "Admin-approved shops" },
          { icon: KeyRound, label: "One-Time Code", sub: "Secure pickup check" },
          { icon: Clock, label: "Live Stock Lock", sub: "Zero overselling" },
          { icon: Percent, label: "50–70% Off INR", sub: "Demo checkout only" }
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="flex items-center gap-3 rounded-xl border border-[#E5DDD0] bg-white px-3.5 py-2.5"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E8F3EC] text-[#1B4332]">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-xs font-bold text-[#1F2421]">{item.label}</p>
                <p className="truncate text-[11px] text-[#5A625E]">{item.sub}</p>
              </div>
            </div>
          );
        })}
      </section>

      <section className="mt-9">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-extrabold text-[#1F2421]">
            Featured Categories
          </h2>
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-bold text-[#1B4332] hover:underline"
          >
            See all
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {FEATURED_TILES.map((tile) => (
            <button
              key={tile.key}
              type="button"
              onClick={() => applyTileFilter(tile.key)}
              className="group relative h-28 overflow-hidden rounded-2xl border border-[#E5DDD0] text-left transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <img
                src={tile.img}
                alt={tile.label}
                loading="lazy"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
              <div className="absolute inset-x-3 bottom-2.5 text-white">
                <p className="text-sm font-bold leading-tight">{tile.label}</p>
                <p className="text-[11px] text-white/80">{tile.sub}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section id="live-marketplace-grid" className="mt-10 scroll-mt-28">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-xl font-extrabold text-[#1F2421]">
              Flash Rescue Drops
            </h2>
            <div className="flex items-center gap-1 font-mono text-xs font-extrabold">
              <span className="rounded bg-[#1F2421] px-1.5 py-0.5 text-white">{flashClock.h}</span>
              <span className="text-[#5A625E]">:</span>
              <span className="rounded bg-[#1F2421] px-1.5 py-0.5 text-white">{flashClock.m}</span>
              <span className="text-[#5A625E]">:</span>
              <span className="rounded bg-[#D97706] px-1.5 py-0.5 text-white">{flashClock.s}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={`inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-semibold transition ${
                vegOnly
                  ? "border-emerald-700 bg-emerald-50 text-emerald-800"
                  : "border-[#D8CEBE] bg-white text-[#3C443F]"
              }`}
            >
              <Leaf className="h-3.5 w-3.5" />
              Veg only
            </button>

            <select
              aria-label="Exclude allergen"
              value={excludeAllergen}
              onChange={(e) => setExcludeAllergen(e.target.value)}
              className="h-8 rounded-full border border-[#D8CEBE] bg-white px-3 text-xs font-semibold text-[#3C443F] focus:border-[#1B4332] focus:outline-none"
            >
              <option value="">All allergens</option>
              {ALLERGEN_OPTIONS.map((item) => (
                <option key={item} value={item}>
                  No {item}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort listings"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="h-8 rounded-full border border-[#D8CEBE] bg-white px-3 text-xs font-semibold text-[#3C443F] focus:border-[#1B4332] focus:outline-none"
            >
              <option value="endingSoon">Ending soon</option>
              <option value="biggestDiscount">Biggest discount</option>
              <option value="priceLow">Price: low to high</option>
            </select>

            {(category !== "ALL" || vegOnly || excludeAllergen || search) && (
              <button
                type="button"
                onClick={resetFilters}
                className="h-8 rounded-full px-2.5 text-xs font-bold text-[#92400E] hover:bg-[#FEF3C7]"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="mt-4">
          {error && (
            <div className="mb-4">
              <ErrorBanner message={error} onRetry={fetchFeed} />
            </div>
          )}

          {loading ? (
            <LoadingCards count={8} />
          ) : listings.length === 0 ? (
            <EmptyState
              title="No matching rescue drops right now"
              description="Try clearing a filter or check back shortly as Ballygunge shops post evening surplus."
              action={
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-xl bg-[#1B4332] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#2D6A4F]"
                >
                  Show all live bags
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {listings.map((item) => (
                <ListingCard key={item.id} listing={item} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-display text-xl font-extrabold text-[#1F2421]">Deals & Offers</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => applyTileFilter("SURPRISE_BAG")}
            className="flex items-center justify-between rounded-2xl bg-[#1B4332] p-5 text-left text-white transition hover:bg-[#245540]"
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#FDE68A]">Daily Drop</p>
              <p className="mt-1 font-display text-lg font-extrabold">Surprise Bags</p>
              <p className="mt-0.5 text-xs text-emerald-100/85">Up to 70% off retail value</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
              <ShoppingBag className="h-6 w-6" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => applyTileFilter("DISCOUNT")}
            className="flex items-center justify-between rounded-2xl bg-[#1F2421] p-5 text-left text-white transition hover:bg-[#2E3430]"
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#FCD34D]">Value Pick</p>
              <p className="mt-1 font-display text-lg font-extrabold">Biggest Discounts</p>
              <p className="mt-0.5 text-xs text-stone-300">Sorted by highest INR savings</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D97706]">
              <Percent className="h-6 w-6" />
            </div>
          </button>

          <Link
            to="/signup"
            className="flex items-center justify-between rounded-2xl border border-[#D8CEBE] bg-[#F2ECE1] p-5 text-left text-[#1F2421] transition hover:border-[#1B4332]"
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#1B4332]">For Shops</p>
              <p className="mt-1 font-display text-lg font-extrabold">Turn Waste to Revenue</p>
              <p className="mt-0.5 text-xs text-[#5A625E]">Keep 85% of every rescued bag</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1B4332] text-white">
              <Store className="h-6 w-6" />
            </div>
          </Link>
        </div>
      </section>

      {partnerShops.length > 0 && (
        <section className="mt-12">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-extrabold text-[#1F2421]">
              Verified Ballygunge Partners
            </h2>
            <span className="text-xs font-semibold text-[#1B4332]">FSSAI checked</span>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {partnerShops.map((shop) => (
              <div
                key={shop.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5DDD0] bg-white px-5 py-4"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F3EC] font-display text-base font-extrabold text-[#1B4332]">
                    {shop.name.charAt(0)}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#1F2421]">{shop.name}</p>
                    <p className="font-mono text-[11px] text-[#5A625E]">FSSAI {shop.fssaiNumber}</p>
                  </div>
                </div>
                <span className="rounded-full bg-[#FAF7F2] px-2.5 py-1 text-xs font-bold text-[#1B4332]">
                  {shop.count} live
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
