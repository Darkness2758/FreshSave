import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { Navbar } from "./components/Navbar";
import type { UserRole } from "./lib/types";
import { HomePage } from "./pages/HomePage";
import { ListingDetailPage } from "./pages/ListingDetailPage";
import { LoginPage } from "./pages/LoginPage";
import { SignupPage } from "./pages/SignupPage";
import { CustomerOrdersPage } from "./pages/CustomerOrdersPage";
import { ShopDashboardPage } from "./pages/ShopDashboardPage";
import { ShopListingsPage } from "./pages/ShopListingsPage";
import { ShopListingFormPage } from "./pages/ShopListingFormPage";
import { ShopVerifyPage } from "./pages/ShopVerifyPage";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";

function ProtectedRoute({ roles, children }: { roles: UserRole[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16">
        <div className="h-32 animate-pulse rounded-2xl bg-[#EFE8DC]" />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (!roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-[#FAF7F2]">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/listings/:id" element={<ListingDetailPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route
                path="/orders"
                element={
                  <ProtectedRoute roles={["CUSTOMER"]}>
                    <CustomerOrdersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shop"
                element={
                  <ProtectedRoute roles={["SHOP"]}>
                    <ShopDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shop/listings"
                element={
                  <ProtectedRoute roles={["SHOP"]}>
                    <ShopListingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shop/listings/new"
                element={
                  <ProtectedRoute roles={["SHOP"]}>
                    <ShopListingFormPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shop/listings/:id/edit"
                element={
                  <ProtectedRoute roles={["SHOP"]}>
                    <ShopListingFormPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shop/verify"
                element={
                  <ProtectedRoute roles={["SHOP"]}>
                    <ShopVerifyPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute roles={["ADMIN"]}>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <footer className="border-t border-[#E5DDD0] bg-white pb-20 pt-10 md:pb-10">
            <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 text-sm sm:grid-cols-4 sm:px-6">
              <div>
                <p className="font-display text-base font-extrabold text-[#1B4332]">FreshSave</p>
                <p className="mt-2 text-xs leading-relaxed text-[#5A625E]">
                  Connecting Ballygunge bakeries, cafés, and kitchens with neighbours to rescue fresh
                  surplus food before closing.
                </p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-[#1F2421]">Discover</p>
                <ul className="mt-2.5 space-y-1.5 text-xs text-[#5A625E]">
                  <li>Surprise Bags</li>
                  <li>Artisan Bakery</li>
                  <li>Café &amp; Coffee</li>
                  <li>Kolkata Meals</li>
                </ul>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-[#1F2421]">Partners</p>
                <ul className="mt-2.5 space-y-1.5 text-xs text-[#5A625E]">
                  <li>Register with FSSAI</li>
                  <li>15% Commission Model</li>
                  <li>One-Time Code Verification</li>
                  <li>Atomic Stock Protection</li>
                </ul>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-[#1F2421]">Trust &amp; Demo</p>
                <ul className="mt-2.5 space-y-1.5 text-xs text-[#5A625E]">
                  <li>Currency: INR (₹)</li>
                  <li>Neighbourhood: Ballygunge</li>
                  <li>Demo payment mode only</li>
                  <li>No real card or UPI stored</li>
                </ul>
              </div>
            </div>
            <div className="mx-auto mt-8 flex max-w-7xl flex-col items-center justify-between gap-2 border-t border-[#F0EAE0] px-4 pt-5 text-xs text-[#5A625E] sm:flex-row sm:px-6">
              <p>© 2026 FreshSave · College Entrepreneurship Pilot, Kolkata.</p>
              <p>All payments are simulated for demonstration.</p>
            </div>
          </footer>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
