import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Leaf } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { ErrorBanner } from "../components/UiStates";

const DEMO_ACCOUNTS = [
  { label: "Customer", email: "customer@freshsave.demo" },
  { label: "Shop (Park Bakes)", email: "shop@freshsave.demo" },
  { label: "Admin", email: "admin@freshsave.demo" }
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const user = await login(email, password);
      if (from) {
        navigate(from);
      } else if (user.role === "ADMIN") {
        navigate("/admin");
      } else if (user.role === "SHOP") {
        navigate("/shop");
      } else {
        navigate("/");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-10 sm:py-16">
      <div className="rounded-3xl border border-[#E5DDD0] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1B4332] text-white">
          <Leaf className="h-5 w-5" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-[#1F2421]">
          Sign in to FreshSave
        </h1>
        <p className="mt-1 text-sm text-[#5A625E]">
          Reserve food bags, manage shop listings, or oversee approvals.
        </p>

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-semibold text-[#1F2421]">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3.5 text-sm focus:border-[#1B4332] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4332]/15"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-semibold text-[#1F2421]">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3.5 text-sm focus:border-[#1B4332] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4332]/15"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="h-11 w-full rounded-xl bg-[#1B4332] text-sm font-bold text-white transition hover:bg-[#2D6A4F] disabled:opacity-60"
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="mt-6 rounded-2xl border border-[#E5DDD0] bg-[#FAF7F2] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#5A625E]">
            Demo accounts (password: FreshSave123!)
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((acct) => (
              <button
                key={acct.email}
                type="button"
                onClick={() => {
                  setEmail(acct.email);
                  setPassword("FreshSave123!");
                }}
                className="rounded-lg border border-[#D8CEBE] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1B4332] hover:bg-[#E8F3EC]"
              >
                {acct.label}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-[#5A625E]">
          New to FreshSave?{" "}
          <Link to="/signup" className="font-semibold text-[#1B4332] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
