// MyOrders.jsx
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShoppingBag,
  Search,
  RefreshCw,
  Package,
  Clock,
  ArrowRight,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  X,
  CreditCard,
  ShieldCheck,
} from "lucide-react";

import Navbar from "../components/Navbar";
import {
  getMyOrders,
  cancelOrder,
} from "../services/orderService";

import { createCheckoutSession } from "../services/paymentService";
import "../styles/MyOrders.css";

const PAGE_SIZE = 10;

const FILTERS = [
  "All",
  "Active",
  "Completed",
  "Cancelled",
];

const ACTIVE_STATUSES = [
  "PLACED",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "OUT_FOR_DELIVERY",
];

const STATUS_LABELS = {
  PLACED: "Placed",
  CONFIRMED: "Confirmed",
  PREPARING: "Preparing",
  READY: "Ready",
  OUT_FOR_DELIVERY: "Out for delivery",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const ORDER_TYPES = {
  DINE_IN: "Dine-in",
  TAKEAWAY: "Takeaway",
  DELIVERY: "Delivery",
};

const formatPrice = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(amount ?? 0);

const formatDate = (date) =>
  new Date(date).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });

const canCancel = (order) =>
  order.status === "PLACED" &&
  order.paymentStatus === "PENDING" &&
  order.paymentMethod === "CASH";

const canContinuePayment = (order) =>
  order.status === "PLACED" &&
  order.paymentMethod === "ONLINE" &&
  order.paymentProvider === "STRIPE" &&
  ["PENDING", "FAILED"].includes(order.paymentStatus);

const canViewPayment = (order) =>
  order.paymentMethod === "ONLINE" &&
  order.paymentProvider === "STRIPE" &&
  order.paymentStatus === "PAID";

const paymentTone = (status) => ({
  PAID: "paid", FAILED: "failed", PENDING: "pending", REFUNDED: "refunded",
}[status] || "neutral");

export default function MyOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 0,
  });

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");

  const cancellingRef = useRef(false);
  const dialogRef = useRef(null);
  const [paymentOrderId, setPaymentOrderId] = useState(null);
  const [paymentError, setPaymentError] = useState(null);
  const paymentLock = useRef(false);
  const paymentRequest = useRef(null);

  useEffect(() => () => paymentRequest.current?.abort(), []);

  // Reset the redirect lock when returning via the browser back button.
  useEffect(() => {
    function onPageShow(event) {
      if (event.persisted) {
        paymentLock.current = false;
        setPaymentOrderId(null);
        setRefreshKey((value) => value + 1);
      }
    }
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  // Retrieve authenticated customer's orders
  useEffect(() => {
    let active = true;

    async function loadOrders() {
      setLoading(true);
      setError("");

      try {
        const response = await getMyOrders(
          page,
          PAGE_SIZE
        );

        if (
          !response.success ||
          !Array.isArray(response.data)
        ) {
          throw new Error(
            response.message || "Unable to retrieve orders."
          );
        }

        if (active) {
          setOrders(response.data);

          setPagination({
            total: response.pagination?.total ?? 0,
            totalPages:
              response.pagination?.totalPages ?? 0,
          });
        }
      } catch (err) {
        if (active) {
          setOrders([]);

          setError(
            err.response?.data?.message ||
              err.message ||
              "Unable to load your orders."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadOrders();

    return () => {
      active = false;
    };
  }, [page, refreshKey]);

  // Native accessible cancellation dialog
  useEffect(() => {
    const dialog = dialogRef.current;

    if (selectedOrder && dialog && !dialog.open) {
      dialog.showModal();
    }

    if (!selectedOrder && dialog?.open) {
      dialog.close();
    }
  }, [selectedOrder]);

  // Search and filter currently loaded page
  const filteredOrders = orders.filter((order) => {
    const query = search.trim().toLowerCase();

    const matchesSearch =
      !query ||
      order.orderNumber?.toLowerCase().includes(query) ||
      order.items?.some((food) =>
        food.name?.toLowerCase().includes(query)
      );

    const matchesFilter =
      filter === "All" ||
      (filter === "Active" &&
        ACTIVE_STATUSES.includes(order.status)) ||
      (filter === "Completed" &&
        order.status === "COMPLETED") ||
      (filter === "Cancelled" &&
        order.status === "CANCELLED");

    return matchesSearch && matchesFilter;
  });

  function refreshOrders() {
    setRefreshKey((value) => value + 1);
  }

  async function continuePayment(order) {
    if (!canContinuePayment(order) || paymentLock.current || cancellingRef.current || selectedOrder) return;
    paymentLock.current = true;
    setPaymentOrderId(order._id);
    setPaymentError(null);
    const controller = new AbortController();
    paymentRequest.current = controller;
    let redirecting = false;
    try {
      const response = await createCheckoutSession(order._id, { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (response?.success !== true || response.data?.orderId !== order._id) {
        throw new Error("Invalid checkout response");
      }
      const url = new URL(response.data.checkoutUrl);
      if (url.origin !== "https://checkout.stripe.com" || url.username || url.password) {
        throw new Error("Invalid checkout destination");
      }
      window.location.assign(url.href);
      redirecting = true;
    } catch (err) {
      if (!controller.signal.aborted) {
        setPaymentError({ orderId: order._id, message: err.response?.data?.message || "Unable to open secure checkout. Refresh your orders or view order details before trying again." });
      }
    } finally {
      if (!controller.signal.aborted && !redirecting) {
        paymentLock.current = false;
        setPaymentOrderId(null);
      }
    }
  }

  function openCancelDialog(order) {
    if (!canCancel(order) || paymentLock.current) return;

    setSelectedOrder(order);
    setReason("");
    setCancelError("");
    setMessage("");
  }

  function closeCancelDialog() {
    if (cancellingRef.current) return;

    setSelectedOrder(null);
    setReason("");
    setCancelError("");
  }

  async function confirmCancellation(event) {
    event.preventDefault();

    if (!selectedOrder || cancellingRef.current) {
      return;
    }

    cancellingRef.current = true;
    setCancelling(true);
    setCancelError("");

    try {
      const response = await cancelOrder(
        selectedOrder._id,
        reason.trim()
      );

      if (!response.success) {
        throw new Error(
          response.message || "Cancellation failed."
        );
      }

      setOrders((previous) =>
        previous.map((order) =>
          order._id === selectedOrder._id
            ? {
                ...order,
                ...response.data,
                status: "CANCELLED",
              }
            : order
        )
      );

      setSelectedOrder(null);
      setReason("");
      setMessage("Your order has been cancelled successfully.");

      refreshOrders();
    } catch (err) {
      setCancelError(
        err.response?.data?.message ||
          err.message ||
          "Unable to confirm cancellation. Please refresh your orders."
      );
    } finally {
      cancellingRef.current = false;
      setCancelling(false);
    }
  }

  return (
    <div className="rd-orders">
      <Navbar />

      <main className="rd-mo-main">
        <Link className="rd-mo-back" to="/user">
          ← Back to dashboard
        </Link>

        {/* Hero */}
        <header className="rd-mo-hero">
          <div>
            <span>RESERVEDINE · YOUR DINING JOURNEY</span>
            <h1>My Orders</h1>
            <p>
              Every delicious moment, all in one place.
            </p>
          </div>

          <ShoppingBag
            className="rd-mo-hero-icon"
            size={76}
            aria-hidden="true"
          />
        </header>

        {/* Search and filters */}
        <section className="rd-mo-toolbar">
          <div className="rd-mo-toolbar-top">
            <div>
              <h2>Order history</h2>
              <small>
                {pagination.total} total orders
              </small>
            </div>

            <button
              type="button"
              className="rd-mo-refresh"
              disabled={loading || cancelling || Boolean(paymentOrderId)}
              onClick={refreshOrders}
            >
              <RefreshCw
                size={17}
                className={
                  loading ? "rd-mo-spinner" : ""
                }
              />
              Refresh
            </button>
          </div>

          <div className="rd-mo-search">
            <Search size={20} aria-hidden="true" />

            <input
              type="search"
              value={search}
              aria-label="Search orders on this page"
              placeholder="Search order number or food..."
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </div>

          <div
            className="rd-mo-filters"
            aria-label="Filter orders"
          >
            {FILTERS.map((item) => (
              <button
                type="button"
                key={item}
                aria-pressed={filter === item}
                onClick={() => setFilter(item)}
              >
                {item}
              </button>
            ))}
          </div>

          <small className="rd-mo-muted">
            Search and filters apply to the current page.
          </small>
        </section>

        {message && (
          <div className="rd-mo-success" role="status">
            {message}
          </div>
        )}

        {/* Loading */}
        {loading ? (
          <section className="rd-mo-empty" role="status">
            <RefreshCw
              size={40}
              className="rd-mo-spinner"
            />

            <h2>Loading your orders...</h2>
            <p>Please wait a moment.</p>
          </section>
        ) : error ? (
          /* Error */
          <section className="rd-mo-empty">
            <AlertCircle size={44} />

            <h2>Unable to load orders</h2>
            <p role="alert">{error}</p>

            <button
              className="rd-mo-primary"
              onClick={refreshOrders}
            >
              Try again
            </button>
          </section>
        ) : filteredOrders.length === 0 ? (
          /* Empty state */
          <section className="rd-mo-empty">
            <Package size={52} />

            <h2>
              {pagination.total === 0
                ? "Your food journey starts here"
                : "No matching orders"}
            </h2>

            <p>
              {pagination.total === 0
                ? "Explore our menu and place your first delicious order."
                : "Try another search, filter or page."}
            </p>

            {pagination.total === 0 ? (
              <Link
                className="rd-mo-primary"
                to="/food-recommendations"
              >
                Explore menu
                <ArrowRight size={18} />
              </Link>
            ) : (
              <button
                className="rd-mo-primary"
                onClick={() => {
                  setSearch("");
                  setFilter("All");
                }}
              >
                Clear filters
              </button>
            )}
          </section>
        ) : (
          /* Order cards */
          <section className="rd-mo-list">
            {filteredOrders.map((order) => {
              const itemCount = order.items.reduce(
                (total, food) => total + food.quantity,
                0
              );

              return (
                <article
                  className="rd-mo-card"
                  key={order._id}
                >
                  <header className="rd-mo-card-header">
                    <div className="rd-mo-order-ref">
                      <small>ORDER REFERENCE</small>

                      <strong>{order.orderNumber}</strong>

                      <span>
                        <Clock size={14} />
                        {formatDate(order.createdAt)}
                      </span>
                    </div>

                    <span
                      className={`rd-mo-status rd-mo-status-${order.status.toLowerCase()}`}
                    >
                      {STATUS_LABELS[order.status] ||
                        order.status}
                    </span>
                  </header>

                  <div className="rd-mo-food-list">
                    {order.items.slice(0, 3).map((food) => (
                      <div
                        className="rd-mo-food"
                        key={food.foodId}
                      >
                        <img
                          src={
                            food.image ||
                            "/images/food-spread.avif"
                          }
                          alt=""
                          loading="lazy"
                          onError={(event) => {
                            if (
                              !event.currentTarget.dataset
                                .fallback
                            ) {
                              event.currentTarget.dataset
                                .fallback = "1";

                              event.currentTarget.src =
                                "/images/food-spread.avif";
                            }
                          }}
                        />

                        <div>
                          <strong>{food.name}</strong>
                          <small>
                            {formatPrice(food.price)} ×{" "}
                            {food.quantity}
                          </small>
                        </div>

                        <strong>
                          {formatPrice(food.itemTotal)}
                        </strong>
                      </div>
                    ))}

                    {order.items.length > 3 && (
                      <small className="rd-mo-muted">
                        + {order.items.length - 3} more
                        dishes
                      </small>
                    )}
                  </div>

                  <div className="rd-mo-meta">
                    <div>
                      <small>Order type</small>
                      <strong>
                        {ORDER_TYPES[order.orderType]}
                      </strong>
                    </div>

                    <div>
                      <small>Quantity</small>
                      <strong>
                        {itemCount}{" "}
                        {itemCount === 1 ? "item" : "items"}
                      </strong>
                    </div>

                    <div>
                      <small>Payment</small>
                      <strong className={`rd-mo-payment-tone rd-mo-payment-${paymentTone(order.paymentStatus)}`}>
                        {order.paymentMethod === "CASH"
                          ? "Cash"
                          : "Online"}{" "}
                        · {order.paymentStatus}
                      </strong>
                    </div>

                    <div>
                      <small>Order total</small>
                      <strong className="rd-mo-price">
                        {formatPrice(order.totalAmount)}
                      </strong>
                    </div>
                  </div>

                  {order.status === "CANCELLED" &&
                    order.cancellationReason && (
                      <p className="rd-mo-cancel-note">
                        Cancellation reason:{" "}
                        {order.cancellationReason}
                      </p>
                    )}

                  {canContinuePayment(order) && (
                    <div className="rd-mo-payment-notice">
                      <AlertCircle size={20} aria-hidden="true" />
                      <div>
                        <strong>{order.paymentStatus === "PENDING" ? "Payment confirmation pending" : "Payment unsuccessful"}</strong>
                        <small>{order.paymentStatus === "PENDING" ? "Resume your existing checkout. If you already paid, check your payment status first." : "Retry securely using the same order. No new order is needed."}</small>
                      </div>
                    </div>
                  )}
                  {paymentError?.orderId === order._id && (
                    <p className="rd-mo-error" role="alert">{paymentError.message}</p>
                  )}
                  <footer className="rd-mo-actions">
                    {canContinuePayment(order) && (
                      <button type="button" className="rd-mo-primary rd-mo-retry-payment"
                        disabled={Boolean(paymentOrderId) || cancelling}
                        onClick={() => continuePayment(order)}>
                        {paymentOrderId === order._id ? <RefreshCw size={18} className="rd-mo-spinner" /> : <CreditCard size={18} />}
                        {paymentOrderId === order._id ? "Opening secure checkout..." : `${order.paymentStatus === "PENDING" ? "Resume Payment" : "Retry Payment"} · ${formatPrice(order.totalAmount)}`}
                      </button>
                    )}
                    {canViewPayment(order) && (
                      <Link className="rd-mo-primary" to={`/payment-success?orderId=${encodeURIComponent(order._id)}`}>
                        <ShieldCheck size={17} /> View Payment
                      </Link>
                    )}
                    {canContinuePayment(order) && order.paymentStatus === "PENDING" && (
                      <Link className="rd-mo-primary" to={`/payment-cancelled?orderId=${encodeURIComponent(order._id)}`}>
                        Check payment status
                      </Link>
                    )}
                    <Link
                      className="rd-mo-primary"
                      to={`/order-confirmation/${order._id}`}
                    >
                      View details
                      <ArrowRight size={17} />
                    </Link>

                    {canCancel(order) && (
                      <button
                        type="button"
                        className="rd-mo-danger"
                        disabled={cancelling || Boolean(paymentOrderId)}
                        onClick={() =>
                          openCancelDialog(order)
                        }
                      >
                        Cancel order
                      </button>
                    )}
                  </footer>
                  {canContinuePayment(order) && <small className="rd-mo-secure-payment"><ShieldCheck size={15} /> Secure payment powered by Stripe</small>}
                </article>
              );
            })}
          </section>
        )}

        {/* Pagination */}
        {!loading &&
          !error &&
          pagination.totalPages > 1 && (
            <nav
              className="rd-mo-pagination"
              aria-label="Order history pagination"
            >
              <button
                type="button"
                disabled={page <= 1 || Boolean(paymentOrderId)}
                onClick={() =>
                  setPage((value) => value - 1)
                }
              >
                <ChevronLeft size={18} />
                Previous
              </button>

              <span>
                Page {page} of {pagination.totalPages}
              </span>

              <button
                type="button"
                disabled={page >= pagination.totalPages || Boolean(paymentOrderId)}
                onClick={() =>
                  setPage((value) => value + 1)
                }
              >
                Next
                <ChevronRight size={18} />
              </button>
            </nav>
          )}

        {/* Cancellation dialog */}
        <dialog
          ref={dialogRef}
          className="rd-mo-dialog"
          aria-labelledby="rd-mo-dialog-title"
          onCancel={(event) => {
            event.preventDefault();
            closeCancelDialog();
          }}
        >
          {selectedOrder && (
            <form onSubmit={confirmCancellation}>
              <div className="rd-mo-dialog-header">
                <AlertCircle size={32} />

                <button
                  type="button"
                  aria-label="Close cancellation dialog"
                  disabled={cancelling}
                  onClick={closeCancelDialog}
                >
                  <X size={22} />
                </button>
              </div>

              <h2 id="rd-mo-dialog-title">
                Cancel this order?
              </h2>

              <p>
                This action cannot be undone. Your order
                will be marked as cancelled.
              </p>

              <div className="rd-mo-dialog-reference">
                <small>Order reference</small>
                <strong>
                  {selectedOrder.orderNumber}
                </strong>
              </div>

              <label>
                Cancellation reason (optional)
                <textarea
                  value={reason}
                  maxLength={500}
                  rows={4}
                  disabled={cancelling}
                  placeholder="Tell us why you are cancelling..."
                  onChange={(event) =>
                    setReason(event.target.value)
                  }
                />
              </label>

              <small className="rd-mo-muted">
                {reason.length}/500 characters
              </small>

              {cancelError && (
                <p className="rd-mo-error" role="alert">
                  {cancelError}
                </p>
              )}

              <div className="rd-mo-dialog-actions">
                <button
                  type="button"
                  className="rd-mo-secondary"
                  disabled={cancelling}
                  onClick={closeCancelDialog}
                >
                  Keep order
                </button>

                <button
                  type="submit"
                  className="rd-mo-danger-solid"
                  disabled={cancelling}
                >
                  {cancelling
                    ? "Cancelling..."
                    : "Confirm cancellation"}
                </button>
              </div>
            </form>
          )}
        </dialog>
      </main>
    </div>
  );
}
