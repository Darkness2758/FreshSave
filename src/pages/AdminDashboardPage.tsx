import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  IndianRupee,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  TrendingUp,
  X
} from "lucide-react";
import { apiRequest } from "../lib/api";
import type { Order, Shop } from "../lib/types";
import { categoryLabel, formatDateTime, formatINR } from "../lib/format";
import { EmptyState, ErrorBanner, StatusBadge } from "../components/UiStates";
import { useRealtime } from "../lib/useRealtime";

interface AdminMetrics {
  gmvPaise: number;
  commissionEarnedPaise: number;
  shopPayoutPaise: number;
  customerSavingsPaise: number;
  mealsSaved: number;
  totalOrders: number;
  pickedUpOrders: number;
  reservedOrders: number;
  noShowOrders: number;
  completionRate: number;
  noShowRate: number;
  liveListings: number;
  pendingShops: number;
  approvedShops: number;
  rejectedShops: number;
  totalShops: number;
}

interface ShopRevenueRow {
  shopId: string;
  shopName: string;
  gmvPaise: number;
  commissionPaise: number;
  payoutPaise: number;
  mealsSaved: number;
  pickedUpCount: number;
  reservedCount: number;
  noShowCount: number;
}

interface AuditLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: string;
  createdAt: string;
  actor: {
    fullName: string;
    email: string;
    role: string;
  } | null;
}

type AdminTab = "overview" | "shops" | "orders" | "audit";

const QUICK_REASONS = [
  "Invalid or unreadable FSSAI number",
  "Incomplete shop address details",
  "Duplicate shop registration"
];

function csvCell(value: string | number): string {
  const str = String(value).replace(/"/g, '""');
  return `"${str}"`;
}

export function AdminDashboardPage() {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [revenueByShop, setRevenueByShop] = useState<ShopRevenueRow[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  const [shopSearch, setShopSearch] = useState("");
  const [shopFilter, setShopFilter] = useState("ALL");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderFilter, setOrderFilter] = useState("ALL");

  const [rejectTarget, setRejectTarget] = useState<Shop | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadOverview = useCallback(async (isManual = false) => {
    try {
      setError(null);
      if (isManual) setRefreshing(true);
      const res = await apiRequest<{
        metrics: AdminMetrics;
        revenueByShop: ShopRevenueRow[];
        shops: Shop[];
        orders: Order[];
        auditLogs: AuditLogItem[];
      }>("/api/admin/overview");
      setMetrics(res.metrics);
      setRevenueByShop(res.revenueByShop ?? []);
      setShops(res.shops);
      setOrders(res.orders);
      setAuditLogs(res.auditLogs ?? []);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load admin overview");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useRealtime((event) => {
    if (
      event.type === "ORDER_UPDATED" ||
      event.type === "SHOP_UPDATED" ||
      event.type === "LISTING_UPDATED"
    ) {
      loadOverview();
    }
  });

  const handleShopStatus = async (
    shop: Shop,
    status: "APPROVED" | "REJECTED",
    reason?: string
  ) => {
    setBusyId(shop.id);
    setError(null);
    try {
      await apiRequest(`/api/admin/shops/${shop.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, rejectionReason: reason })
      });
      setRejectTarget(null);
      setRejectReason("");
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update shop status");
    } finally {
      setBusyId(null);
    }
  };

  const filteredShops = useMemo(() => {
    const q = shopSearch.trim().toLowerCase();
    return shops.filter((shop) => {
      if (shopFilter !== "ALL" && shop.status !== shopFilter) return false;
      if (!q) return true;
      return (
        shop.name.toLowerCase().includes(q) ||
        shop.fssaiNumber.toLowerCase().includes(q) ||
        (shop.owner?.fullName ?? "").toLowerCase().includes(q) ||
        (shop.owner?.email ?? "").toLowerCase().includes(q)
      );
    });
  }, [shops, shopFilter, shopSearch]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((order) => {
      if (orderFilter !== "ALL" && order.status !== orderFilter) return false;
      if (!q) return true;
      return (
        order.pickupCode.toLowerCase().includes(q) ||
        (order.customer?.fullName ?? "").toLowerCase().includes(q) ||
        (order.shop?.name ?? "").toLowerCase().includes(q) ||
        (order.listing?.title ?? "").toLowerCase().includes(q)
      );
    });
  }, [orders, orderFilter, orderSearch]);

  const exportOrdersCsv = () => {
    const header = [
      "Order ID",
      "Created At",
      "Pickup Code",
      "Customer",
      "Shop",
      "Item",
      "Qty",
      "Amount (INR)",
      "Commission 15% (INR)",
      "Shop Payout (INR)",
      "Status"
    ];
    const rows = filteredOrders.map((order) => [
      order.id,
      formatDateTime(order.createdAt),
      order.pickupCode,
      order.customer?.fullName ?? "",
      order.shop?.name ?? "",
      order.listing?.title ?? "",
      order.quantity,
      (order.totalAmountPaise / 100).toFixed(2),
      (order.commissionPaise / 100).toFixed(2),
      (order.shopEarningsPaise / 100).toFixed(2),
      order.status
    ]);
    const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "freshsave-orders.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-5 px-4 py-8 sm:px-6">
        <div className="h-24 animate-pulse rounded-3xl bg-[#EFE8DC]" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-[#EFE8DC]" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-3xl bg-[#EFE8DC]" />
      </div>
    );
  }

  const totalOrdersCount = metrics?.totalOrders ?? 0;
  const pickedPct =
    totalOrdersCount > 0 ? Math.round(((metrics?.pickedUpOrders ?? 0) / totalOrdersCount) * 100) : 0;
  const reservedPct =
    totalOrdersCount > 0 ? Math.round(((metrics?.reservedOrders ?? 0) / totalOrdersCount) * 100) : 0;
  const noShowPct =
    totalOrdersCount > 0 ? Math.max(0, 100 - pickedPct - reservedPct) : 0;
  const maxShopGmv = Math.max(1, ...revenueByShop.map((r) => r.gmvPaise));

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-7 sm:px-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-[#1B4332] p-6 text-white sm:flex-row sm:items-center sm:p-7">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FDE68A]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin Control Console
          </div>
          <h1 className="mt-2.5 font-display text-2xl font-extrabold sm:text-3xl">
            FreshSave Operations · Ballygunge
          </h1>
          <p className="mt-1 text-sm text-emerald-100/90">
            Verify FSSAI shop licences, monitor 15% commission revenue, and audit every rescue order.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {lastUpdated && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-emerald-50">
              <span className="h-2 w-2 rounded-full bg-emerald-300" />
              Live · {lastUpdated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
          <button
            type="button"
            disabled={refreshing}
            onClick={() => loadOverview(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-xs font-bold text-[#1B4332] transition hover:bg-[#FAF7F2] disabled:opacity-70"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-5">
          <ErrorBanner message={error} onRetry={() => loadOverview(true)} />
        </div>
      )}

      {metrics && metrics.pendingShops > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-[#FEF3C7] px-5 py-3.5 text-sm text-[#92400E]">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>
              <strong>
                {metrics.pendingShops} {metrics.pendingShops === 1 ? "shop" : "shops"} awaiting
                FSSAI approval.
              </strong>{" "}
              Unapproved shops cannot publish listings.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setTab("shops");
              setShopFilter("PENDING");
            }}
            className="rounded-lg bg-[#92400E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#78350F]"
          >
            Review queue
          </button>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-2 border-b border-[#E5DDD0] pb-3">
        {[
          { key: "overview" as const, label: "Overview", icon: TrendingUp },
          {
            key: "shops" as const,
            label: "Shops & FSSAI",
            icon: Store,
            badge: metrics?.pendingShops
          },
          {
            key: "orders" as const,
            label: "Orders Ledger",
            icon: ClipboardList,
            count: metrics?.totalOrders
          },
          { key: "audit" as const, label: "Audit Log", icon: Activity }
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition ${
                active
                  ? "bg-[#1B4332] text-white"
                  : "border border-[#E5DDD0] bg-white text-[#3C443F] hover:bg-[#F2ECE1]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
              {item.badge ? (
                <span className="rounded-full bg-[#D97706] px-2 py-0.5 text-[11px] font-bold text-white">
                  {item.badge}
                </span>
              ) : null}
              {!item.badge && typeof item.count === "number" ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    active ? "bg-white/20 text-white" : "bg-[#F2ECE1] text-[#5A625E]"
                  }`}
                >
                  {item.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {tab === "overview" && metrics && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#1B4332]/25 bg-[#E8F3EC] p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-[#1B4332]">
                  Commission Earned (15%)
                </p>
                <IndianRupee className="h-4 w-4 text-[#1B4332]" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-[#1B4332]">
                {formatINR(metrics.commissionEarnedPaise)}
              </p>
              <p className="mt-1 text-xs font-medium text-[#2D6A4F]">
                From {metrics.pickedUpOrders} completed pickups
              </p>
            </div>

            <div className="rounded-2xl border border-[#E5DDD0] bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-[#5A625E]">
                  Completed GMV
                </p>
                <TrendingUp className="h-4 w-4 text-[#1B4332]" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-[#1F2421]">
                {formatINR(metrics.gmvPaise)}
              </p>
              <p className="mt-1 text-xs text-[#5A625E]">
                Shop payouts: {formatINR(metrics.shopPayoutPaise)}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E5DDD0] bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-[#5A625E]">
                  Meals Saved
                </p>
                <ShoppingBag className="h-4 w-4 text-[#1B4332]" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-[#1F2421]">
                {metrics.mealsSaved}
              </p>
              <p className="mt-1 text-xs font-medium text-emerald-800">
                {formatINR(metrics.customerSavingsPaise)} saved by locals
              </p>
            </div>

            <div className="rounded-2xl border border-[#E5DDD0] bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-[#5A625E]">
                  Pickup Completion
                </p>
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-[#1F2421]">
                {metrics.completionRate}%
              </p>
              <p className="mt-1 text-xs text-[#5A625E]">
                No-show rate: {metrics.noShowRate}% ({metrics.noShowOrders})
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#E5DDD0] bg-white p-6 lg:col-span-5">
              <h2 className="font-display text-lg font-bold text-[#1F2421]">Order Health</h2>
              <p className="mt-0.5 text-xs text-[#5A625E]">
                Distribution across all {metrics.totalOrders} orders
              </p>

              <div className="mt-5 flex h-4 w-full overflow-hidden rounded-full bg-[#EFE8DC]">
                <div
                  className="bg-[#1B4332] transition-all"
                  style={{ width: `${pickedPct}%` }}
                  title={`Picked up ${pickedPct}%`}
                />
                <div
                  className="bg-[#D97706] transition-all"
                  style={{ width: `${reservedPct}%` }}
                  title={`Reserved ${reservedPct}%`}
                />
                <div
                  className="bg-red-500 transition-all"
                  style={{ width: `${noShowPct}%` }}
                  title={`No-show ${noShowPct}%`}
                />
              </div>

              <div className="mt-5 space-y-3 text-sm">
                <div className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3.5 py-2.5">
                  <span className="flex items-center gap-2 font-medium text-[#1F2421]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#1B4332]" />
                    Picked up
                  </span>
                  <span className="font-bold text-[#1B4332]">
                    {metrics.pickedUpOrders} ({pickedPct}%)
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3.5 py-2.5">
                  <span className="flex items-center gap-2 font-medium text-[#1F2421]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
                    Ready for pickup
                  </span>
                  <span className="font-bold text-[#92400E]">
                    {metrics.reservedOrders} ({reservedPct}%)
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3.5 py-2.5">
                  <span className="flex items-center gap-2 font-medium text-[#1F2421]">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
                    No-shows
                  </span>
                  <span className="font-bold text-red-700">
                    {metrics.noShowOrders} ({noShowPct}%)
                  </span>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[#F0EAE0] pt-4 text-center">
                <div>
                  <p className="font-display text-lg font-extrabold text-[#1F2421]">
                    {metrics.approvedShops}
                  </p>
                  <p className="text-[11px] text-[#5A625E]">Approved shops</p>
                </div>
                <div>
                  <p className="font-display text-lg font-extrabold text-[#D97706]">
                    {metrics.pendingShops}
                  </p>
                  <p className="text-[11px] text-[#5A625E]">Pending</p>
                </div>
                <div>
                  <p className="font-display text-lg font-extrabold text-[#1B4332]">
                    {metrics.liveListings}
                  </p>
                  <p className="text-[11px] text-[#5A625E]">Live listings</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5DDD0] bg-white p-6 lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#1F2421]">
                    Partner Revenue Breakdown
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5A625E]">
                    Completed sales, 15% FreshSave commission, and net shop payout
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab("shops")}
                  className="text-xs font-bold text-[#1B4332] hover:underline"
                >
                  Manage shops →
                </button>
              </div>

              {revenueByShop.length === 0 ? (
                <div className="mt-6 text-sm text-[#5A625E]">No partner shops registered yet.</div>
              ) : (
                <div className="mt-5 space-y-4">
                  {revenueByShop.map((row) => {
                    const widthPct = row.gmvPaise > 0 ? Math.max(6, Math.round((row.gmvPaise / maxShopGmv) * 100)) : 0;
                    return (
                      <div key={row.shopId} className="rounded-xl border border-[#F0EAE0] bg-[#FAF7F2] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-[#1F2421]">{row.shopName}</p>
                            <p className="text-xs text-[#5A625E]">
                              {row.mealsSaved} meals rescued · {row.reservedCount} active ·{" "}
                              {row.noShowCount} no-shows
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-display text-base font-extrabold text-[#1B4332]">
                              {formatINR(row.gmvPaise)}
                            </p>
                            <p className="text-[11px] font-semibold text-[#92400E]">
                              Commission: {formatINR(row.commissionPaise)}
                            </p>
                          </div>
                        </div>
                        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E8E0D2]">
                          <div
                            className="h-full rounded-full bg-[#1B4332] transition-all"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "shops" && (
        <section className="mt-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A817D]" />
              <input
                type="text"
                value={shopSearch}
                onChange={(e) => setShopSearch(e.target.value)}
                placeholder="Search shop name, owner, or FSSAI..."
                className="h-10 w-full rounded-xl border border-[#D8CEBE] bg-white pl-10 pr-3 text-sm focus:border-[#1B4332] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {["ALL", "PENDING", "APPROVED", "REJECTED"].map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setShopFilter(status)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    shopFilter === status
                      ? "bg-[#1B4332] text-white"
                      : "border border-[#D8CEBE] bg-white text-[#3C443F] hover:bg-[#F2ECE1]"
                  }`}
                >
                  {status === "ALL"
                    ? "All"
                    : status === "PENDING"
                      ? "Pending"
                      : status === "APPROVED"
                        ? "Approved"
                        : "Rejected"}
                </button>
              ))}
            </div>
          </div>

          {filteredShops.length === 0 ? (
            <EmptyState
              title="No matching shops"
              description="Try clearing the search query or switching the status filter."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-sm">
                  <thead className="border-b border-[#E5DDD0] bg-[#FAF7F2] text-xs font-semibold uppercase tracking-wide text-[#5A625E]">
                    <tr>
                      <th className="px-4 py-3">Shop</th>
                      <th className="px-4 py-3">Owner</th>
                      <th className="px-4 py-3">FSSAI Licence</th>
                      <th className="px-4 py-3">Listings / Orders</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EAE0]">
                    {filteredShops.map((shop) => (
                      <tr key={shop.id} className="hover:bg-[#FAF7F2]/70">
                        <td className="px-4 py-3.5">
                          <p className="font-bold text-[#1F2421]">{shop.name}</p>
                          <p className="text-xs text-[#5A625E]">
                            {categoryLabel(shop.category)} · {shop.address}
                          </p>
                          {shop.rejectionReason && (
                            <p className="mt-1 text-xs font-medium text-red-700">
                              Reason: {shop.rejectionReason}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-[#1F2421]">{shop.owner?.fullName}</p>
                          <p className="text-xs text-[#5A625E]">{shop.owner?.email}</p>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#3C443F]">
                          {shop.fssaiNumber}
                        </td>
                        <td className="px-4 py-3.5 text-[#3C443F]">
                          {shop._count?.listings ?? 0} listings · {shop._count?.orders ?? 0} orders
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={shop.status} />
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex gap-2">
                            {shop.status !== "APPROVED" && (
                              <button
                                type="button"
                                disabled={busyId === shop.id}
                                onClick={() => handleShopStatus(shop, "APPROVED")}
                                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#1B4332] px-3 text-xs font-semibold text-white hover:bg-[#2D6A4F] disabled:opacity-50"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Approve
                              </button>
                            )}
                            {shop.status !== "REJECTED" && (
                              <button
                                type="button"
                                disabled={busyId === shop.id}
                                onClick={() => {
                                  setRejectTarget(shop);
                                  setRejectReason("");
                                }}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50"
                              >
                                <X className="h-3.5 w-3.5" />
                                Reject
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {tab === "orders" && (
        <section className="mt-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A817D]" />
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search pickup code, customer, shop..."
                className="h-10 w-full rounded-xl border border-[#D8CEBE] bg-white pl-10 pr-3 text-sm focus:border-[#1B4332] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap gap-1.5">
                {["ALL", "RESERVED", "PICKED_UP", "NO_SHOW"].map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setOrderFilter(status)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      orderFilter === status
                        ? "bg-[#1B4332] text-white"
                        : "border border-[#D8CEBE] bg-white text-[#3C443F] hover:bg-[#F2ECE1]"
                    }`}
                  >
                    {status === "ALL"
                      ? "All"
                      : status === "PICKED_UP"
                        ? "Picked up"
                        : status === "NO_SHOW"
                          ? "No-show"
                          : "Reserved"}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={filteredOrders.length === 0}
                onClick={exportOrdersCsv}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#D8CEBE] bg-white px-3 text-xs font-bold text-[#1B4332] hover:bg-[#E8F3EC] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <EmptyState
              title="No matching orders"
              description="Adjust your search query or status filter to view more transactions."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead className="border-b border-[#E5DDD0] bg-[#FAF7F2] text-xs font-semibold uppercase tracking-wide text-[#5A625E]">
                    <tr>
                      <th className="px-4 py-3">Order</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Shop</th>
                      <th className="px-4 py-3">Code</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">15% Fee</th>
                      <th className="px-4 py-3">Payout</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EAE0]">
                    {filteredOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-[#FAF7F2]/70">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#1F2421]">
                            {order.quantity}× {order.listing?.title}
                          </p>
                          <p className="text-xs text-[#5A625E]">{formatDateTime(order.createdAt)}</p>
                        </td>
                        <td className="px-4 py-3 text-[#3C443F]">{order.customer?.fullName}</td>
                        <td className="px-4 py-3 text-[#3C443F]">{order.shop?.name}</td>
                        <td className="px-4 py-3 font-mono text-xs font-bold text-[#1B4332]">
                          {order.pickupCode}
                        </td>
                        <td className="px-4 py-3 font-semibold">{formatINR(order.totalAmountPaise)}</td>
                        <td className="px-4 py-3 font-semibold text-[#92400E]">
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
      )}

      {tab === "audit" && (
        <section className="mt-6">
          {auditLogs.length === 0 ? (
            <EmptyState
              title="No audit events yet"
              description="Shop approvals, reservations, and pickup code redemptions will appear here."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white">
              <ul className="divide-y divide-[#F0EAE0]">
                {auditLogs.map((log) => (
                  <li
                    key={log.id}
                    className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E8F3EC] text-[#1B4332]">
                        <Activity className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#1B4332]">
                            {log.action}
                          </span>
                          <span className="rounded bg-[#F2ECE1] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#5A625E]">
                            {log.entityType}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#5A625E]">
                          {log.actor ? `${log.actor.fullName} (${log.actor.role})` : "System"} ·{" "}
                          {log.metadata}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-[#7A817D]">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
            <h2 className="font-display text-xl font-extrabold text-[#1F2421]">
              Reject {rejectTarget.name}?
            </h2>
            <p className="mt-1 text-sm text-[#5A625E]">
              Active listings from this shop will be paused immediately until re-approved.
            </p>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {QUICK_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejectReason(preset)}
                  className="rounded-full border border-[#D8CEBE] bg-[#FAF7F2] px-2.5 py-1 text-[11px] font-semibold text-[#3C443F] hover:border-[#1B4332]"
                >
                  {preset}
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Optional reason shown to the shop owner..."
              className="mt-3 w-full rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3.5 py-2.5 text-sm focus:border-[#1B4332] focus:bg-white focus:outline-none"
            />

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={busyId === rejectTarget.id}
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason("");
                }}
                className="h-11 rounded-xl border border-[#D8CEBE] bg-white text-sm font-semibold text-[#1F2421]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === rejectTarget.id}
                onClick={() => handleShopStatus(rejectTarget, "REJECTED", rejectReason)}
                className="h-11 rounded-xl bg-red-700 text-sm font-bold text-white hover:bg-red-800 disabled:opacity-60"
              >
                {busyId === rejectTarget.id ? "Rejecting..." : "Confirm reject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
