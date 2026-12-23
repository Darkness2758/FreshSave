import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2, KeyRound, Plus, ShieldCheck } from "lucide-react";
import { apiRequest } from "../lib/api";
import type { Order, Shop } from "../lib/types";
import { formatDateTime, formatINR } from "../lib/format";
import { ErrorBanner, StatusBadge } from "../components/UiStates";
import { useRealtime } from "../lib/useRealtime";

interface ShopMetrics {
  grossSalesPaise: number;
  commissionPaise: number;
  netEarningsPaise: number;
  mealsRescued: number;
  reservedCount: number;
  pickedUpCount: number;
  noShowCount: number;
  activeListings: number;
  totalListings: number;
}

export function ShopDashboardPage() {
  const [shop, setShop] = useState<Shop | null>(null);
  const [metrics, setMetrics] = useState<ShopMetrics | null>(null);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      setError(null);
      const res = await apiRequest<{
        shop: Shop;
        metrics: ShopMetrics;
        recentOrders: Order[];
      }>("/api/shop/dashboard");
      setShop(res.shop);
      setMetrics(res.metrics);
      setRecentOrders(res.recentOrders);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load shop dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useRealtime((event) => {
    if (event.type === "ORDER_UPDATED" || event.type === "LISTING_UPDATED" || event.type === "SHOP_UPDATED") {
      loadDashboard();
    }
  });

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="h-48 animate-pulse rounded-3xl bg-[#EFE8DC]" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
      {error && (
        <div className="mb-5">
          <ErrorBanner message={error} onRetry={loadDashboard} />
        </div>
      )}

      {shop && (
        <>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-3xl font-extrabold text-[#1F2421]">{shop.name}</h1>
                <StatusBadge status={shop.status} />
              </div>
              <p className="mt-1 text-sm text-[#5A625E]">
                {shop.address} · <span className="font-mono text-xs">FSSAI {shop.fssaiNumber}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/shop/verify"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#D8CEBE] bg-white px-4 text-sm font-semibold text-[#1F2421] hover:bg-[#F2ECE1]"
              >
                <KeyRound className="h-4 w-4 text-[#1B4332]" />
                Verify code
              </Link>
              <Link
                to="/shop/listings/new"
                className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-white ${
                  shop.status === "APPROVED"
                    ? "bg-[#1B4332] hover:bg-[#2D6A4F]"
                    : "pointer-events-none bg-stone-400"
                }`}
              >
                <Plus className="h-4 w-4" />
                Add listing
              </Link>
            </div>
          </div>

          {shop.status === "PENDING" && (
            <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-[#FEF3C7] p-4 text-sm text-[#92400E]">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-bold">Awaiting admin approval</p>
                <p className="mt-0.5">
                  Your FSSAI number ({shop.fssaiNumber}) is under review. You can publish listings
                  once an admin approves your shop.
                </p>
              </div>
            </div>
          )}

          {shop.status === "REJECTED" && (
            <div className="mt-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
              <div>
                <p className="font-bold">Shop verification rejected</p>
                <p className="mt-0.5">
                  {shop.rejectionReason || "Please contact the FreshSave admin team for review."}
                </p>
              </div>
            </div>
          )}

          {shop.status === "APPROVED" && (
            <div className="mt-5 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              Verified & live in Ballygunge. FreshSave retains 15% commission on picked-up orders.
            </div>
          )}

          {metrics && (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 sm:gap-4">
              <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5A625E]">
                  Gross sales
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-[#1F2421]">
                  {formatINR(metrics.grossSalesPaise)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5A625E]">
                  15% commission
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-[#92400E]">
                  {formatINR(metrics.commissionPaise)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#1B4332]/25 bg-[#E8F3EC] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#1B4332]">
                  Net earnings
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-[#1B4332]">
                  {formatINR(metrics.netEarningsPaise)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5A625E]">
                  Meals rescued
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-[#1F2421]">
                  {metrics.mealsRescued}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5A625E]">
                  Active / No-shows
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-[#1F2421]">
                  {metrics.activeListings} <span className="text-base font-medium text-[#5A625E]">/ {metrics.noShowCount}</span>
                </p>
              </div>
            </div>
          )}

          <section className="mt-8">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#1F2421]">Recent orders</h2>
              <Link to="/shop/listings" className="text-sm font-semibold text-[#1B4332] hover:underline">
                Manage listings →
              </Link>
            </div>

            {recentOrders.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-dashed border-[#D8CEBE] bg-white p-10 text-center text-sm text-[#5A625E]">
                No customer reservations yet. Active orders will appear here in real time.
              </div>
            ) : (
              <div className="mt-3 overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b border-[#E5DDD0] bg-[#FAF7F2] text-xs font-semibold uppercase tracking-wide text-[#5A625E]">
                      <tr>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Item</th>
                        <th className="px-4 py-3">Code</th>
                        <th className="px-4 py-3">Total</th>
                        <th className="px-4 py-3">Commission</th>
                        <th className="px-4 py-3">Your payout</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0EAE0]">
                      {recentOrders.map((order) => (
                        <tr key={order.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#1F2421]">{order.customer?.fullName}</p>
                            <p className="text-xs text-[#5A625E]">{formatDateTime(order.createdAt)}</p>
                          </td>
                          <td className="px-4 py-3 text-[#3C443F]">
                            {order.quantity}× {order.listing?.title}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-bold text-[#1B4332]">
                            {order.pickupCode}
                          </td>
                          <td className="px-4 py-3 font-semibold">{formatINR(order.totalAmountPaise)}</td>
                          <td className="px-4 py-3 text-[#92400E]">
                            {formatINR(order.commissionPaise)}
                          </td>
                          <td className="px-4 py-3 font-semibold text-emerald-800">
                            {formatINR(order.shopEarningsPaise)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={order.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
