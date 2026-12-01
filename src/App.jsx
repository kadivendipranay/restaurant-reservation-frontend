
import { useEffect } from "react";
import {
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";

// Notifications
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

// Public pages
import Home from "./pages/Home";
import Login from "./pages/Login";
import FoodRecommendations from "./pages/FoodRecommendations";

// Customer pages
import UserPage from "./pages/UserPage";
import Checkout from "./pages/Checkout";
import OrderConfirmation from "./pages/OrderConfirmation";
import MyOrders from "./pages/MyOrders";

// Admin pages
import AdminPage from "./pages/AdminPage";

// Global components
import ProtectedRoute from "./components/ProtectedRoute";
import AIChatbot from "./components/AIChatbot";

// Global context
import { CartProvider } from "./context/CartContext";
import { useAuth } from "./context/AuthContext";

/**
 * Reset scroll position when navigating
 * between application pages.
 */
function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant",
    });
  }, [pathname]);

  return null;
}

/**
 * Role-aware AI assistant.
 *
 * Available for guests and customers.
 * Hidden for administrators and admin routes.
 */
function GlobalAIChatbot() {
  const { pathname } = useLocation();
  const { token, role } = useAuth();

  const normalizedRole = (role || "").toUpperCase();

  const isAdmin =
    Boolean(token) && normalizedRole === "ADMIN";

  const isAdminRoute =
    pathname === "/admin" ||
    pathname.startsWith("/admin/");

  if (isAdmin || isAdminRoute) {
    return null;
  }

  return <AIChatbot />;
}

/**
 * ReserveDine application routes.
 */
function AppRoutes() {
  return (
    <Routes>
      {/* ==============================
          PUBLIC ROUTES
      ============================== */}

      <Route path="/" element={<Home />} />

      <Route path="/login" element={<Login />} />

      <Route
        path="/food-recommendations"
        element={<FoodRecommendations />}
      />

      {/* ==============================
          CUSTOMER ROUTES
      ============================== */}

      <Route
        path="/user"
        element={
          <ProtectedRoute allowedRole="USER">
            <UserPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/checkout"
        element={
          <ProtectedRoute allowedRole="USER">
            <Checkout />
          </ProtectedRoute>
        }
      />

      <Route
        path="/my-orders"
        element={
          <ProtectedRoute allowedRole="USER">
            <MyOrders />
          </ProtectedRoute>
        }
      />

      <Route
        path="/order-confirmation/:orderId"
        element={
          <ProtectedRoute allowedRole="USER">
            <OrderConfirmation />
          </ProtectedRoute>
        }
      />

      {/* ==============================
          ADMIN ROUTES
      ============================== */}

      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRole="ADMIN">
            <AdminPage />
          </ProtectedRoute>
        }
      />

      {/* ==============================
          FALLBACK ROUTE
      ============================== */}

      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />
    </Routes>
  );
}

/**
 * Root application component.
 */
export default function App() {
  return (
    <CartProvider>
      {/* Global navigation behavior */}
      <ScrollToTop />

      {/* Application routing */}
      <AppRoutes />

      {/* Role-aware AI assistant */}
      <GlobalAIChatbot />

      {/* Global notifications */}
      <ToastContainer
        position="top-right"
        autoClose={3000}
        newestOnTop
        closeOnClick
        pauseOnHover
        pauseOnFocusLoss
        draggable
        limit={3}
        theme="light"
      />
    </CartProvider>
  );
}
