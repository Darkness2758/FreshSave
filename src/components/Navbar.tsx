import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  Home,
  KeyRound,
  Leaf,
  LogOut,
  MapPin,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  User as UserIcon,
  X
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";
import type { Listing } from "../lib/types";
import { formatINR } from "../lib/format";

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Listing[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<{ listings: Listing[] }>(
          `/api/listings?search=${encodeURIComponent(trimmed)}`
        );
        setSuggestions(res.listings.slice(0, 5));
      } catch {
        setSuggestions([]);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    const trimmed = query.trim();
    if (trimmed) {
      navigate(`/?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate("/");
    }
  };

  const handleLogout = () => {
    logout();
    setAccountOpen(false);
    setMobileOpen(false);
    navigate("/");
  };

  const quickCategories = [
    { label: "All food", to: "/" },
    { label: "Surprise Bags", to: "/?category=SURPRISE_BAG" },
    { label: "Bakery", to: "/?category=BAKERY" },
    { label: "Café", to: "/?category=CAFE" },
    { label: "Restaurant", to: "/?category=RESTAURANT" },
    { label: "Veg Only", to: "/?vegOnly=true" }
  ];

  const isActive = (path: string) => location.pathname === path;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#E5DDD0] bg-white shadow-[0_1px_0_rgba(31,36,33,0.03)]">
        <div className="bg-[#1B4332] text-emerald-50">
          <div className="mx-auto flex h-8 max-w-7xl items-center justify-between px-4 text-[11px] font-medium sm:px-6">
            <p className="truncate">
              FreshSave Kolkata pilot · Rescue fresh surplus food before closing at 50–70% off
            </p>
            <div className="hidden items-center gap-4 sm:flex">
              <span>FSSAI verified shops</span>
              <span className="rounded bg-white/15 px-2 py-0.5 font-semibold text-white">INR ₹</span>
            </div>
          </div>
        </div>

        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:gap-5 sm:px-6">
          <Link to="/" className="flex shrink-0 items-center gap-2" onClick={() => setMobileOpen(false)}>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B4332] text-white">
              <Leaf className="h-5 w-5" />
            </div>
            <div className="leading-none">
              <span className="block font-display text-lg font-extrabold tracking-tight text-[#1B4332]">
                FreshSave
              </span>
              <span className="hidden text-[10px] font-medium text-[#5A625E] sm:block">
                Food Rescue Market
              </span>
            </div>
          </Link>

          <div ref={searchRef} className="relative hidden flex-1 md:block md:max-w-xl">
            <form onSubmit={handleSearchSubmit} className="flex items-center">
              <div className="relative w-full">
                <input
                  type="text"
                  value={query}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setShowSuggestions(true);
                  }}
                  placeholder="Search croissants, surprise bags, rolls, cafés..."
                  className="h-11 w-full rounded-full border border-[#D8CEBE] bg-[#FAF7F2] pl-4 pr-14 text-sm text-[#1F2421] placeholder:text-[#7A817D] focus:border-[#1B4332] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4332]/15"
                />
                <button
                  type="submit"
                  aria-label="Search food"
                  className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#1B4332] text-white transition hover:bg-[#2D6A4F]"
                >
                  <Search className="h-4 w-4" />
                </button>
              </div>
            </form>

            {showSuggestions && query.trim().length >= 2 && (
              <div className="absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white shadow-xl">
                {suggestions.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-[#5A625E]">No live items match &ldquo;{query}&rdquo;</p>
                ) : (
                  <ul className="divide-y divide-[#F2ECE1]">
                    {suggestions.map((item) => (
                      <li key={item.id}>
                        <Link
                          to={`/listings/${item.id}`}
                          onClick={() => setShowSuggestions(false)}
                          className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-[#FAF7F2]"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <Search className="h-3.5 w-3.5 shrink-0 text-[#7A817D]" />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[#1F2421]">{item.title}</p>
                              <p className="truncate text-xs text-[#5A625E]">{item.shop?.name}</p>
                            </div>
                          </div>
                          <span className="shrink-0 font-bold text-[#1B4332]">
                            {formatINR(item.discountedPricePaise)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-[#E5DDD0] bg-[#FAF7F2] px-3 py-1.5 lg:flex">
            <MapPin className="h-4 w-4 text-[#1B4332]" />
            <div className="leading-tight">
              <p className="text-[10px] font-medium text-[#5A625E]">Pickup in</p>
              <p className="text-xs font-bold text-[#1F2421]">Ballygunge, Kolkata</p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            {user?.role === "CUSTOMER" && (
              <Link
                to="/orders"
                className="hidden h-10 items-center gap-1.5 rounded-full border border-[#E5DDD0] bg-[#FAF7F2] px-3.5 text-xs font-bold text-[#1F2421] hover:bg-[#F2ECE1] sm:inline-flex"
              >
                <ShoppingBag className="h-4 w-4 text-[#1B4332]" />
                My Orders
              </Link>
            )}

            {user?.role === "SHOP" && (
              <Link
                to="/shop/verify"
                className="hidden h-10 items-center gap-1.5 rounded-full border border-[#E5DDD0] bg-[#FAF7F2] px-3.5 text-xs font-bold text-[#1B4332] hover:bg-[#E8F3EC] sm:inline-flex"
              >
                <KeyRound className="h-4 w-4" />
                Verify Code
              </Link>
            )}

            {user ? (
              <div ref={accountRef} className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => setAccountOpen((v) => !v)}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-[#D8CEBE] bg-white pl-2.5 pr-3 text-sm font-semibold text-[#1F2421] hover:bg-[#FAF7F2]"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1B4332] text-[11px] font-bold text-white">
                    {user.fullName.charAt(0).toUpperCase()}
                  </span>
                  <span className="max-w-[110px] truncate text-xs">{user.fullName}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#5A625E]" />
                </button>

                {accountOpen && (
                  <div className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white py-1.5 shadow-xl">
                    <div className="border-b border-[#F2ECE1] px-4 py-2.5">
                      <p className="truncate text-sm font-bold text-[#1F2421]">{user.fullName}</p>
                      <p className="truncate text-xs text-[#5A625E]">{user.email}</p>
                      <span className="mt-1 inline-block rounded-full bg-[#E8F3EC] px-2 py-0.5 text-[10px] font-bold uppercase text-[#1B4332]">
                        {user.role}
                      </span>
                    </div>

                    {user.role === "CUSTOMER" && (
                      <Link
                        to="/orders"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#1F2421] hover:bg-[#FAF7F2]"
                      >
                        <ShoppingBag className="h-4 w-4 text-[#1B4332]" />
                        My Orders & Savings
                      </Link>
                    )}

                    {user.role === "SHOP" && (
                      <>
                        <Link
                          to="/shop"
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#1F2421] hover:bg-[#FAF7F2]"
                        >
                          <Store className="h-4 w-4 text-[#1B4332]" />
                          Shop Dashboard
                        </Link>
                        <Link
                          to="/shop/listings"
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#1F2421] hover:bg-[#FAF7F2]"
                        >
                          <ShoppingBag className="h-4 w-4 text-[#1B4332]" />
                          Manage Listings
                        </Link>
                        <Link
                          to="/shop/verify"
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#1F2421] hover:bg-[#FAF7F2]"
                        >
                          <KeyRound className="h-4 w-4 text-[#1B4332]" />
                          Verify Pickup Code
                        </Link>
                      </>
                    )}

                    {user.role === "ADMIN" && (
                      <Link
                        to="/admin"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#1F2421] hover:bg-[#FAF7F2]"
                      >
                        <ShieldCheck className="h-4 w-4 text-[#1B4332]" />
                        Admin Console
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 border-t border-[#F2ECE1] px-4 py-2.5 text-left text-sm font-semibold text-red-700 hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden items-center gap-2 md:flex">
                <Link
                  to="/login"
                  className="inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold text-[#1B4332] hover:bg-[#E8F3EC]"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex h-10 items-center rounded-full bg-[#1B4332] px-4 text-sm font-semibold text-white transition hover:bg-[#2D6A4F]"
                >
                  Join FreshSave
                </Link>
              </div>
            )}

            <button
              type="button"
              aria-label="Toggle navigation"
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] text-[#1F2421] md:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <div className="hidden border-t border-[#F0EAE0] bg-[#FAF7F2] md:block">
          <div className="mx-auto flex h-11 max-w-7xl items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-2 overflow-x-auto">
              <Link
                to="/"
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#1F2421] px-3 text-xs font-bold text-white"
              >
                <Menu className="h-3.5 w-3.5" />
                Categories
              </Link>
              {quickCategories.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  className="shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#3C443F] transition hover:bg-[#EAE3D5] hover:text-[#1B4332]"
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="flex shrink-0 items-center gap-3 text-xs">
              {user?.role === "SHOP" && (
                <Link to="/shop" className="font-bold text-[#1B4332] hover:underline">
                  Shop Portal
                </Link>
              )}
              {user?.role === "ADMIN" && (
                <Link to="/admin" className="font-bold text-[#1B4332] hover:underline">
                  Admin Portal
                </Link>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-bold text-[#92400E]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#D97706]" />
                Demo Payment Mode
              </span>
            </div>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-[#E5DDD0] bg-[#FAF7F2] px-4 pb-4 pt-3 md:hidden">
            <form onSubmit={handleSearchSubmit} className="mb-3 flex gap-2">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search food or shops..."
                className="h-10 flex-1 rounded-full border border-[#D8CEBE] bg-white px-4 text-sm focus:border-[#1B4332] focus:outline-none"
              />
              <button
                type="submit"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1B4332] text-white"
              >
                <Search className="h-4 w-4" />
              </button>
            </form>

            <div className="flex flex-col gap-1">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-[#1F2421] hover:bg-[#EAE3D5]"
              >
                Browse Food
              </Link>
              {user?.role === "CUSTOMER" && (
                <Link
                  to="/orders"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-[#1F2421] hover:bg-[#EAE3D5]"
                >
                  My Orders & Savings
                </Link>
              )}
              {user?.role === "SHOP" && (
                <>
                  <Link
                    to="/shop"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm font-semibold text-[#1F2421] hover:bg-[#EAE3D5]"
                  >
                    Shop Dashboard
                  </Link>
                  <Link
                    to="/shop/listings"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm font-semibold text-[#1F2421] hover:bg-[#EAE3D5]"
                  >
                    Manage Listings
                  </Link>
                  <Link
                    to="/shop/verify"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm font-semibold text-[#1F2421] hover:bg-[#EAE3D5]"
                  >
                    Verify Pickup Code
                  </Link>
                </>
              )}
              {user?.role === "ADMIN" && (
                <Link
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-[#1F2421] hover:bg-[#EAE3D5]"
                >
                  Admin Console
                </Link>
              )}
            </div>

            <div className="mt-3 border-t border-[#E5DDD0] pt-3">
              {user ? (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-[#1F2421]">{user.fullName}</p>
                    <p className="text-xs uppercase text-[#5A625E]">{user.role}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-xl border border-[#D8CEBE] bg-white px-3.5 py-2 text-sm font-semibold text-[#1F2421]"
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex h-10 items-center justify-center rounded-xl border border-[#D8CEBE] bg-white text-sm font-semibold text-[#1B4332]"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setMobileOpen(false)}
                    className="flex h-10 items-center justify-center rounded-xl bg-[#1B4332] text-sm font-semibold text-white"
                  >
                    Join FreshSave
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-4 border-t border-[#E5DDD0] bg-white/95 backdrop-blur md:hidden">
        <Link
          to="/"
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
            isActive("/") ? "text-[#1B4332]" : "text-[#5A625E]"
          }`}
        >
          <Home className="h-5 w-5" />
          Home
        </Link>
        <Link
          to="/?category=SURPRISE_BAG"
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-[#5A625E]"
        >
          <ShoppingBag className="h-5 w-5" />
          Bags
        </Link>
        {user?.role === "SHOP" ? (
          <Link
            to="/shop/verify"
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
              isActive("/shop/verify") ? "text-[#1B4332]" : "text-[#5A625E]"
            }`}
          >
            <KeyRound className="h-5 w-5" />
            Verify
          </Link>
        ) : (
          <Link
            to={user?.role === "ADMIN" ? "/admin" : "/orders"}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
              isActive("/orders") || isActive("/admin") ? "text-[#1B4332]" : "text-[#5A625E]"
            }`}
          >
            {user?.role === "ADMIN" ? (
              <>
                <ShieldCheck className="h-5 w-5" />
                Admin
              </>
            ) : (
              <>
                <ShoppingBag className="h-5 w-5" />
                Orders
              </>
            )}
          </Link>
        )}
        <Link
          to={
            user
              ? user.role === "SHOP"
                ? "/shop"
                : user.role === "ADMIN"
                  ? "/admin"
                  : "/orders"
              : "/login"
          }
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-[#5A625E]"
        >
          <UserIcon className="h-5 w-5" />
          {user ? "Account" : "Sign in"}
        </Link>
      </nav>
    </>
  );
}
