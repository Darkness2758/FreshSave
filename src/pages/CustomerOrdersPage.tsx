import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Clock, MapPin, ShoppingBag } from "lucide-react";
import { apiRequest } from "../lib/api";
import type { Order } from "../lib/types";
import { formatDateTime, formatINR, formatPickupWindow } from "../lib/format";
import { EmptyState, ErrorBanner, StatusBadge } from "../components/UiStates";
import { useRealtime } from "../lib/useRealtime";

interface OrdersSummary {
  totalSavedPaise: number;
  mealsRescued: number;
  activeOrders: number;
  completedOrders: number;
  noShows: number;
}

export function CustomerOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [summary, setSummary] = useState<OrdersSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    try {
      setError(null);
      const res = await apiRequest<{ orders: Order[]; summary: OrdersSummary }>("/api/orders/mine");
      setOrders(res.orders);
      setSummary(res.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your orders");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useRealtime((event) => {
    if (event.type === "ORDER_UPDATED") {
      loadOrders();
    }
  });

  const active = orders.filter((o) => o.status === "RESERVED");
  const history = orders.filter((o) => o.status !== "RESERVED");

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-[#1F2421]">My Orders</h1>
          <p className="mt-1 text-sm text-[#5A625E]">
            Active pickup codes, order history, and your total savings.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1B4332] px-4 text-sm font-semibold text-white hover:bg-[#2D6A4F]"
        >
          <ShoppingBag className="h-4 w-4" />
          Browse bags
        </Link>
      </div>

      {summary && (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#5A625E]">
              Money saved
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-[#1B4332]">
              {formatINR(summary.totalSavedPaise)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#5A625E]">
              Meals rescued
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-[#1F2421]">
              {summary.mealsRescued}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#5A625E]">
              Ready to pick up
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-[#D97706]">
              {summary.activeOrders}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#5A625E]">
              No-shows
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-[#5A625E]">
              {summary.noShows}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-5">
          <ErrorBanner message={error} onRetry={loadOrders} />
        </div>
      )}

      {loading ? (
        <div className="mt-6 space-y-3">
          <div className="h-32 animate-pulse rounded-2xl bg-[#EFE8DC]" />
          <div className="h-32 animate-pulse rounded-2xl bg-[#EFE8DC]" />
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No reservations yet"
            description="Browse live surplus bags in Ballygunge and reserve your first discounted meal."
            action={
              <Link
                to="/"
                className="rounded-xl bg-[#1B4332] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#2D6A4F]"
              >
                Explore live food
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {active.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-bold text-[#1F2421]">
                Active pickups ({active.length})
              </h2>
              <div className="mt-3 space-y-3">
                {active.map((order) => (
                  <div
                    key={order.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[#1B4332]/25 bg-white p-5 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={order.status} />
                        <span className="text-xs font-medium text-[#5A625E]">
                          Demo payment · {order.quantity}×
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#1F2421]">
                        {order.listing?.title}
                      </h3>
                      <p className="flex items-center gap-1.5 text-sm text-[#5A625E]">
                        <MapPin className="h-4 w-4 text-[#1B4332]" />
                        {order.shop?.name} — {order.shop?.address}
                      </p>
                      <p className="flex items-center gap-1.5 text-sm font-medium text-[#92400E]">
                        <Clock className="h-4 w-4" />
                        Pickup {formatPickupWindow(order.pickupWindowStart, order.pickupWindowEnd)}
                      </p>
                    </div>
                    <div className="rounded-2xl border-2 border-dashed border-[#1B4332]/40 bg-[#E8F3EC] px-6 py-3.5 text-center">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1B4332]">
                        One-time pickup code
                      </p>
                      <p className="mt-0.5 font-mono text-3xl font-extrabold tracking-widest text-[#1B4332]">
                        {order.pickupCode}
                      </p>
                      <p className="mt-1 text-xs font-semibold text-[#1B4332]">
                        Paid {formatINR(order.totalAmountPaise)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="font-display text-lg font-bold text-[#1F2421]">
              Order history ({history.length})
            </h2>
            {history.length === 0 ? (
              <p className="mt-2 text-sm text-[#5A625E]">Completed pickups and past orders appear here.</p>
            ) : (
              <div className="mt-3 overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left text-sm">
                    <thead className="border-b border-[#E5DDD0] bg-[#FAF7F2] text-xs font-semibold uppercase tracking-wide text-[#5A625E]">
                      <tr>
                        <th className="px-4 py-3">Order</th>
                        <th className="px-4 py-3">Shop</th>
                        <th className="px-4 py-3">Code</th>
                        <th className="px-4 py-3">Paid</th>
                        <th className="px-4 py-3">Saved</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0EAE0]">
                      {history.map((order) => (
                        <tr key={order.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#1F2421]">
                              {order.quantity}× {order.listing?.title}
                            </p>
                            <p className="text-xs text-[#5A625E]">{formatDateTime(order.createdAt)}</p>
                          </td>
                          <td className="px-4 py-3 text-[#3C443F]">{order.shop?.name}</td>
                          <td className="px-4 py-3 font-mono text-xs font-bold text-[#3C443F]">
                            {order.pickupCode}
                          </td>
                          <td className="px-4 py-3 font-semibold text-[#1F2421]">
                            {formatINR(order.totalAmountPaise)}
                          </td>
                          <td className="px-4 py-3 font-semibold text-emerald-800">
                            {order.status === "PICKED_UP"
                              ? formatINR(order.originalTotalPaise - order.totalAmountPaise)
                              : "–"}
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
        </div>
      )}
    </div>
  );
}
