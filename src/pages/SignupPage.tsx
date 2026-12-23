import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Store, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { ErrorBanner } from "../components/UiStates";

export function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState<"CUSTOMER" | "SHOP">("CUSTOMER");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const [shopName, setShopName] = useState("");
  const [shopCategory, setShopCategory] = useState("BAKERY");
  const [shopAddress, setShopAddress] = useState("");
  const [fssaiNumber, setFssaiNumber] = useState("");
  const [closingTime, setClosingTime] = useState("22:00");
  const [shopDescription, setShopDescription] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload =
        role === "SHOP"
          ? {
              role,
              fullName,
              email,
              phone,
              password,
              shop: {
                name: shopName,
                category: shopCategory,
                address: shopAddress,
                neighborhood: "Ballygunge, Kolkata",
                fssaiNumber,
                closingTime,
                description: shopDescription
              }
            }
          : { role, fullName, email, phone, password };

      const user = await signup(payload);
      navigate(user.role === "SHOP" ? "/shop" : "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-8 sm:py-12">
      <div className="rounded-3xl border border-[#E5DDD0] bg-white p-6 shadow-sm sm:p-8">
        <h1 className="font-display text-2xl font-extrabold text-[#1F2421]">
          Create your FreshSave account
        </h1>
        <p className="mt-1 text-sm text-[#5A625E]">
          Join Ballygunge neighbours saving good food every evening.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setRole("CUSTOMER")}
            className={`flex h-12 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition ${
              role === "CUSTOMER"
                ? "border-[#1B4332] bg-[#E8F3EC] text-[#1B4332]"
                : "border-[#DDD4C6] bg-[#FAF7F2] text-[#3C443F]"
            }`}
          >
            <User className="h-4 w-4" />
            Customer
          </button>
          <button
            type="button"
            onClick={() => setRole("SHOP")}
            className={`flex h-12 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition ${
              role === "SHOP"
                ? "border-[#1B4332] bg-[#E8F3EC] text-[#1B4332]"
                : "border-[#DDD4C6] bg-[#FAF7F2] text-[#3C443F]"
            }`}
          >
            <Store className="h-4 w-4" />
            Food Shop
          </button>
        </div>

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-[#1F2421]">Full name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Aarav Sen"
                className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3.5 text-sm focus:border-[#1B4332] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#1F2421]">Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98300 XXXXX"
                className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3.5 text-sm focus:border-[#1B4332] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#1F2421]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3.5 text-sm focus:border-[#1B4332] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#1F2421]">Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3.5 text-sm focus:border-[#1B4332] focus:bg-white focus:outline-none"
            />
          </div>

          {role === "SHOP" && (
            <div className="space-y-4 rounded-2xl border border-[#E5DDD0] bg-[#FAF7F2] p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#1B4332]">
                Shop details (Admin verifies before publishing)
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-semibold text-[#1F2421]">Shop name</label>
                  <input
                    type="text"
                    required
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="Ballygunge Bakehouse"
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-white px-3.5 text-sm focus:border-[#1B4332] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#1F2421]">Category</label>
                  <select
                    value={shopCategory}
                    onChange={(e) => setShopCategory(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-white px-3 text-sm focus:border-[#1B4332] focus:outline-none"
                  >
                    <option value="BAKERY">Bakery</option>
                    <option value="CAFE">Café</option>
                    <option value="RESTAURANT">Restaurant</option>
                    <option value="SWEET_SHOP">Sweet Shop</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#1F2421]">
                  FSSAI registration / licence number (14 digits)
                </label>
                <input
                  type="text"
                  required
                  maxLength={14}
                  pattern="\d{14}"
                  value={fssaiNumber}
                  onChange={(e) => setFssaiNumber(e.target.value.replace(/\D/g, ""))}
                  placeholder="12824019001234"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-white px-3.5 font-mono text-sm focus:border-[#1B4332] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-semibold text-[#1F2421]">Address</label>
                  <input
                    type="text"
                    required
                    value={shopAddress}
                    onChange={(e) => setShopAddress(e.target.value)}
                    placeholder="24 Gariahat Road, Ballygunge"
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-white px-3.5 text-sm focus:border-[#1B4332] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#1F2421]">Closing time</label>
                  <input
                    type="time"
                    value={closingTime}
                    onChange={(e) => setClosingTime(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-white px-3 text-sm focus:border-[#1B4332] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#1F2421]">
                  Short description
                </label>
                <textarea
                  rows={2}
                  value={shopDescription}
                  onChange={(e) => setShopDescription(e.target.value)}
                  placeholder="Artisan breads, sandwiches, and pastries baked daily."
                  className="mt-1.5 w-full rounded-xl border border-[#D8CEBE] bg-white px-3.5 py-2.5 text-sm focus:border-[#1B4332] focus:outline-none"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="h-11 w-full rounded-xl bg-[#1B4332] text-sm font-bold text-white transition hover:bg-[#2D6A4F] disabled:opacity-60"
          >
            {submitting
              ? "Creating account..."
              : role === "SHOP"
                ? "Submit shop for approval"
                : "Create customer account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#5A625E]">
          Already registered?{" "}
          <Link to="/login" className="font-semibold text-[#1B4332] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
