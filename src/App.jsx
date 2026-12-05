import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import ProtectedRoute from "./components/ProtectedRoute";
import { CartProvider } from "./context/CartContext";
import { useAuth } from "./context/AuthContext";

// Load each page only when its route is visited.
const Home = lazy(() => import("./pages/Home"));
const Login = lazy(() => import("./pages/Login"));
const FoodRecommendations = lazy(() => import("./pages/FoodRecommendations"));
const UserPage = lazy(() => import("./pages/UserPage"));
const Checkout = lazy(() => import("./pages/Checkout"));
const OrderConfirmation = lazy(() => import("./pages/OrderConfirmation"));
const MyOrders = lazy(() => import("./pages/MyOrders"));
const PaymentSuccess = lazy(() => import("./pages/PaymentSuccess"));
const PaymentCancelled = lazy(() => import("./pages/PaymentCancelled"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
const AIChatbot = lazy(() => import("./components/AIChatbot"));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

function PageLoader() {
  return (
    <div role="status" aria-live="polite" style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#fcfaf2", color: "#164b37", padding: 24, textAlign: "center" }}>
      <div>
        <strong style={{ fontFamily: "Georgia, serif", fontSize: 28 }}>Reserve<span style={{ color: "#94691e" }}>Dine</span></strong>
        <p style={{ marginTop: 12, fontSize: 14 }}>Loading your experience…</p>
      </div>
    </div>
  );
}

function GlobalAIChatbot() {
  const { pathname } = useLocation();
  const { token, role } = useAuth();
  const normalizedRole = (role || "").toUpperCase();
  const isAdmin = Boolean(token) && normalizedRole === "ADMIN";
  const path = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  const isAdminRoute = path === "/admin" || path.startsWith("/admin/");
  const isCheckoutRoute = path === "/checkout";
  const isPaymentResultRoute = path === "/payment-success" || path === "/payment-cancelled";
  if (isAdmin || isAdminRoute || isCheckoutRoute || isPaymentResultRoute) return null;
  return <Suspense fallback={null}><AIChatbot /></Suspense>;
}

function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/food-recommendations" element={<FoodRecommendations />} />
        <Route path="/user" element={<ProtectedRoute allowedRole="USER"><UserPage /></ProtectedRoute>} />
        <Route path="/checkout" element={<ProtectedRoute allowedRole="USER"><Checkout /></ProtectedRoute>} />
        <Route path="/my-orders" element={<ProtectedRoute allowedRole="USER"><MyOrders /></ProtectedRoute>} />
        <Route path="/order-confirmation/:orderId" element={<ProtectedRoute allowedRole="USER"><OrderConfirmation /></ProtectedRoute>} />
        <Route path="/payment-success" element={<ProtectedRoute allowedRole="USER"><PaymentSuccess /></ProtectedRoute>} />
        <Route path="/payment-cancelled" element={<ProtectedRoute allowedRole="USER"><PaymentCancelled /></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute allowedRole="ADMIN"><AdminPage /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <CartProvider>
      <ScrollToTop />
      <AppRoutes />
      <GlobalAIChatbot />
      <ToastContainer position="top-right" autoClose={3000} newestOnTop closeOnClick pauseOnHover pauseOnFocusLoss draggable limit={3} theme="light" />
    </CartProvider>
  );
}
