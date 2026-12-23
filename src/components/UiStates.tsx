import type { ReactNode } from "react";
import { AlertCircle } from "lucide-react";

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    APPROVED: "bg-emerald-50 text-emerald-800 border-emerald-200",
    PICKED_UP: "bg-emerald-50 text-emerald-800 border-emerald-200",
    PENDING: "bg-[#FEF3C7] text-[#92400E] border-amber-200",
    RESERVED: "bg-[#FEF3C7] text-[#92400E] border-amber-200",
    REJECTED: "bg-red-50 text-red-800 border-red-200",
    NO_SHOW: "bg-red-50 text-red-800 border-red-200",
    SOLD_OUT: "bg-stone-100 text-stone-700 border-stone-200",
    EXPIRED: "bg-stone-100 text-stone-700 border-stone-200",
    INACTIVE: "bg-stone-100 text-stone-600 border-stone-200"
  };

  const labels: Record<string, string> = {
    APPROVED: "Approved",
    PICKED_UP: "Picked up",
    PENDING: "Pending approval",
    RESERVED: "Ready for pickup",
    REJECTED: "Rejected",
    NO_SHOW: "No-show",
    SOLD_OUT: "Sold out",
    EXPIRED: "Expired",
    INACTIVE: "Paused"
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        styles[status] ?? "bg-stone-100 text-stone-700 border-stone-200"
      }`}
    >
      {labels[status] ?? status}
    </span>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
    >
      <div className="flex items-center gap-2.5">
        <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#D8CEBE] bg-white px-6 py-12 text-center">
      <h3 className="text-lg font-bold text-[#1F2421]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#5A625E]">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function LoadingCards({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white"
        >
          <div className="h-44 animate-pulse bg-[#EFE8DC]" />
          <div className="space-y-3 p-4">
            <div className="h-4 w-24 animate-pulse rounded bg-[#EFE8DC]" />
            <div className="h-5 w-3/4 animate-pulse rounded bg-[#EFE8DC]" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-[#EFE8DC]" />
            <div className="flex justify-between pt-2">
              <div className="h-6 w-20 animate-pulse rounded bg-[#EFE8DC]" />
              <div className="h-6 w-16 animate-pulse rounded bg-[#EFE8DC]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
