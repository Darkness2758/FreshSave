import { useState, type FormEvent } from "react";
import { CheckCircle2, KeyRound, Search } from "lucide-react";
import { apiRequest } from "../lib/api";
import type { Order } from "../lib/types";
import { formatINR, formatPickupWindow } from "../lib/format";
import { ErrorBanner, StatusBadge } from "../components/UiStates";

export function ShopVerifyPage() {
  const [code, setCode] = useState("");
  const [lookupOrder, setLookupOrder] = useState<Order | null>(null);
  const [verifiedOrder, setVerifiedOrder] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setVerifiedOrder(null);
    setLookupOrder(null);
    try {
      const res = await apiRequest<{ order: Order }>("/api/shop/verify/lookup", {
        method: "POST",
        body: JSON.stringify({ code: code.trim().toUpperCase() })
      });
      setLookupOrder(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not look up code");
    } finally {
      setBusy(false);
    }
  };

  const handleRedeem = async () => {
    if (!lookupOrder) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ order: Order }>("/api/shop/verify", {
        method: "POST",
        body: JSON.stringify({ code: lookupOrder.pickupCode })
      });
      setVerifiedOrder(res.order);
      setLookupOrder(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not redeem pickup code");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 pb-16 pt-10 sm:px-6">
      <div className="rounded-3xl border border-[#E5DDD0] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F3EC] text-[#1B4332]">
          <KeyRound className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-[#1F2421]">
          Verify pickup code
        </h1>
        <p className="mt-1 text-sm text-[#5A625E]">
          Enter the customer&apos;s 6-character code. Each code can be redeemed strictly once.
        </p>

        <form onSubmit={handleLookup} className="mt-6 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            required
            maxLength={10}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
            placeholder="FS7K2P"
            className="h-14 flex-1 rounded-2xl border-2 border-[#D8CEBE] bg-[#FAF7F2] px-4 text-center font-mono text-2xl font-extrabold tracking-widest text-[#1B4332] placeholder:text-[#A4A8A4] focus:border-[#1B4332] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || code.trim().length < 4}
            className="inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-6 text-sm font-bold text-white hover:bg-[#2D6A4F] disabled:opacity-50"
          >
            <Search className="h-4 w-4" />
            Check
          </button>
        </form>

        {error && (
          <div className="mt-5">
            <ErrorBanner message={error} />
          </div>
        )}

        {verifiedOrder && (
          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div className="text-sm">
              <p className="font-bold">Pickup verified & completed!</p>
              <p className="mt-0.5">
                Hand over <strong>{verifiedOrder.quantity}× {verifiedOrder.listing?.title}</strong>{" "}
                to <strong>{verifiedOrder.customer?.fullName}</strong>. Your payout of{" "}
                <strong>{formatINR(verifiedOrder.shopEarningsPaise)}</strong> is recorded.
              </p>
            </div>
          </div>
        )}

        {lookupOrder && (
          <div className="mt-6 rounded-2xl border border-[#E5DDD0] bg-[#FAF7F2] p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-lg font-extrabold tracking-wider text-[#1B4332]">
                {lookupOrder.pickupCode}
              </span>
              <StatusBadge status={lookupOrder.status} />
            </div>

            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-[#5A625E]">Customer</span>
                <span className="font-semibold text-[#1F2421]">
                  {lookupOrder.customer?.fullName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5A625E]">Order</span>
                <span className="text-right font-semibold text-[#1F2421]">
                  {lookupOrder.quantity}× {lookupOrder.listing?.title}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5A625E]">Pickup window</span>
                <span className="font-medium text-[#1F2421]">
                  {formatPickupWindow(lookupOrder.pickupWindowStart, lookupOrder.pickupWindowEnd)}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-t border-[#E5DDD0] pt-2">
                <span className="text-[#5A625E]">Order total</span>
                <span className="font-bold text-[#1B4332]">
                  {formatINR(lookupOrder.totalAmountPaise)}
                </span>
              </div>
            </div>

            {lookupOrder.status === "RESERVED" && (
              <button
                type="button"
                disabled={busy}
                onClick={handleRedeem}
                className="mt-5 h-12 w-full rounded-xl bg-[#1B4332] text-sm font-bold text-white hover:bg-[#2D6A4F] disabled:opacity-60"
              >
                {busy ? "Verifying..." : "Confirm handover & redeem code"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
