import { useCallback, useEffect, useRef, useState } from "react";
import {
  ShoppingBag,
  Clock3,
  CheckCircle2,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Truck,
  Utensils,
  XCircle,
  AlertCircle,
  Banknote,
  ArrowRight,
  ClipboardList,
  Phone,
  MapPin,
  UserRound,
  X,
} from "lucide-react";

import {
  getAdminOrders,
  getAdminOrderStats,
  updateAdminOrderStatus,
  cancelAdminOrder,
  collectAdminOrderPayment,
} from "../services/adminOrderService";

import AdminOrderAnalytics from "./AdminOrderAnalytics";
import PaymentCelebration from "./PaymentCelebration";
import "../styles/AdminOrderManager.css";

const PAGE_SIZE = 5;

const STATUSES = [
  "ALL",
  "PLACED",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
  "CANCELLED",
];

const STATUS_LABELS = {
  ALL: "All orders",
  PLACED: "New order",
  CONFIRMED: "Confirmed",
  PREPARING: "Preparing",
  READY: "Ready",
  OUT_FOR_DELIVERY: "Out for delivery",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const ORDER_TYPE_LABELS = {
  DINE_IN: "Dine-in",
  TAKEAWAY: "Takeaway",
  DELIVERY: "Delivery",
};

const ACTION_LABELS = {
  CONFIRMED: "Accept order",
  PREPARING: "Start preparing",
  READY: "Mark as ready",
  OUT_FOR_DELIVERY: "Dispatch order",
  COMPLETED: "Complete order",
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(Number(amount) || 0);

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const getNextStatus = (order) => {
  if (order.paymentMethod === "ONLINE" && order.paymentStatus !== "PAID") {
    return null;
  }

  switch (order.status) {
    case "PLACED":
      return "CONFIRMED";

    case "CONFIRMED":
      return "PREPARING";

    case "PREPARING":
      return "READY";

    case "READY":
      if (order.orderType === "DELIVERY") {
        return "OUT_FOR_DELIVERY";
      }

      return order.paymentStatus === "PAID"
        ? "COMPLETED"
        : null;

    case "OUT_FOR_DELIVERY":
      return order.orderType === "DELIVERY" &&
        order.paymentStatus === "PAID"
        ? "COMPLETED"
        : null;

    default:
      return null;
  }
};

const canCollectPayment = (order) => {
  const requiredStatus =
    order.orderType === "DELIVERY"
      ? "OUT_FOR_DELIVERY"
      : "READY";

  return (
    order.status === requiredStatus &&
    order.paymentMethod === "CASH" &&
    order.paymentStatus === "PENDING"
  );
};

const canCancelOrder = (order) =>
  ["PLACED", "CONFIRMED", "PREPARING", "READY"].includes(
    order.status
  ) && order.paymentMethod === "CASH" &&
  order.paymentStatus === "PENDING";

const getErrorMessage = (error, fallback) =>
  error.response?.data?.message || fallback;

function OrderCard({ order, busy, onAction }) {
  const nextStatus = getNextStatus(order);
  const onlinePaymentBlocked =
    order.paymentMethod === "ONLINE" &&
    order.paymentStatus !== "PAID" &&
    !["COMPLETED", "CANCELLED"].includes(order.status);
  const onlinePaymentMessage =
    order.paymentStatus === "PENDING"
      ? "Awaiting online payment"
      : order.paymentStatus === "FAILED"
        ? "Awaiting customer payment retry"
        : "Online payment requires review";

  const TypeIcon =
    order.orderType === "DELIVERY"
      ? Truck
      : order.orderType === "DINE_IN"
        ? Utensils
        : ShoppingBag;

  return (
    <article className="aom-order-card">
      <header className="aom-order-header">
        <div>
          <span className="aom-order-reference">
            {order.orderNumber}
          </span>

          <p className="aom-order-date">
            <Clock3 size={14} />
            {formatDate(order.createdAt)}
          </p>
        </div>

        <span
          className={`aom-status aom-status-${order.status.toLowerCase()}`}
        >
          {STATUS_LABELS[order.status] || order.status}
        </span>
      </header>

      <div className="aom-order-meta">
        <span>
          <TypeIcon size={16} />
          {ORDER_TYPE_LABELS[order.orderType]}
        </span>

        <span>
          <Banknote size={16} />
          {order.paymentMethod}
        </span>

        <span
          className={`aom-payment aom-payment-${order.paymentStatus.toLowerCase()}`}
        >
          {order.paymentStatus}
        </span>
      </div>

      <div className="aom-customer">
        <span>
          <UserRound size={16} />
          {order.customerName}
        </span>

        <span>
          <Phone size={16} />
          {order.phone}
        </span>

        {order.orderType === "DELIVERY" && (
          <span className="aom-address">
            <MapPin size={16} />
            {order.deliveryAddress}, {order.pincode}
          </span>
        )}
      </div>

      <div className="aom-items">
        {order.items?.map((item) => (
          <div className="aom-item" key={item.foodId}>
            <img
              src={item.image || "/images/food-spread.avif"}
              alt={item.name}
              loading="lazy"
              onError={(event) => {
                const fallback = "/images/food-spread.avif";

                if (
                  !event.currentTarget.src.endsWith(fallback)
                ) {
                  event.currentTarget.src = fallback;
                }
              }}
            />

            <div className="aom-item-details">
              <strong>{item.name}</strong>
              <span>
                Qty: {item.quantity} ×{" "}
                {formatCurrency(item.price)}
              </span>
            </div>

            <strong>
              {formatCurrency(item.itemTotal)}
            </strong>
          </div>
        ))}
      </div>

      {order.specialInstructions && (
        <div className="aom-note">
          <strong>Special instructions</strong>
          <p>{order.specialInstructions}</p>
        </div>
      )}

      {order.cancellationReason && (
        <div className="aom-cancellation-note">
          <XCircle size={17} />

          <div>
            <strong>Cancellation reason</strong>
            <p>{order.cancellationReason}</p>
          </div>
        </div>
      )}

      <div className="aom-bill">
        <div>
          <span>Subtotal</span>
          <span>{formatCurrency(order.subtotal)}</span>
        </div>

        <div>
          <span>Tax</span>
          <span>{formatCurrency(order.tax)}</span>
        </div>

        {order.deliveryCharge > 0 && (
          <div>
            <span>Delivery charge</span>
            <span>
              {formatCurrency(order.deliveryCharge)}
            </span>
          </div>
        )}

        <div className="aom-total">
          <strong>Order total</strong>
          <strong>
            {formatCurrency(order.totalAmount)}
          </strong>
        </div>
      </div>

      <footer className="aom-order-actions">
        {onlinePaymentBlocked && (
          <span className="aom-note" role="status">
            <Clock3 size={16} aria-hidden="true" />{" "}
            {onlinePaymentMessage}
          </span>
        )}
        {nextStatus && (
          <button
            type="button"
            className="aom-btn aom-btn-primary"
            disabled={busy}
            onClick={() =>
              onAction({
                type: "status",
                order,
                status: nextStatus,
              })
            }
          >
            {ACTION_LABELS[nextStatus]}
            <ArrowRight size={16} />
          </button>
        )}

        {canCollectPayment(order) && (
          <button
            type="button"
            className="aom-btn aom-btn-payment"
            disabled={busy}
            onClick={() =>
              onAction({
                type: "payment",
                order,
              })
            }
          >
            <Banknote size={17} />
            Record cash payment
          </button>
        )}

        {canCancelOrder(order) && (
          <button
            type="button"
            className="aom-btn aom-btn-danger"
            disabled={busy}
            onClick={() =>
              onAction({
                type: "cancel",
                order,
              })
            }
          >
            <XCircle size={16} />
            Cancel order
          </button>
        )}

        {order.status === "COMPLETED" && (
          <span className="aom-completed-message">
            <CheckCircle2 size={18} />
            Order successfully completed
          </span>
        )}

        {order.status === "CANCELLED" && (
          <span className="aom-cancelled-message">
            <XCircle size={18} />
            Order cancelled
          </span>
        )}
      </footer>
    </article>
  );
}

export default function AdminOrderManager() {
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [filterCounts, setFilterCounts] = useState(null);

  const [status, setStatus] = useState("ALL");
  const [orderType, setOrderType] = useState("ALL");
  const [paymentStatus, setPaymentStatus] =
    useState("ALL");

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] =
    useState("");

  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 0,
  });

  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] =
    useState(true);

  const [error, setError] = useState("");
  const [statsError, setStatsError] = useState("");
  const [message, setMessage] = useState("");
  const [celebration, setCelebration] = useState(null);

  const [refreshKey, setRefreshKey] = useState(0);

  const [action, setAction] = useState(null);
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionLoading, setActionLoading] =
    useState(false);

  const dialogRef = useRef(null);
  const actionLock = useRef(false);

  // Debounce server-side search.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  // Fetch filtered orders.
  useEffect(() => {
    let active = true;

    const fetchOrders = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await getAdminOrders({
          page,
          limit: PAGE_SIZE,
          status,
          orderType,
          paymentStatus,
          search: debouncedSearch,
        });

        if (!active) return;

        if (
          !response.success ||
          !Array.isArray(response.data) ||
          !response.pagination
        ) {
          throw new Error("Invalid order response");
        }

        const totalPages = Number(
          response.pagination.totalPages
        );

        const total = Number(
          response.pagination.total
        );

        if (
          !Number.isInteger(totalPages) ||
          totalPages < 0 ||
          !Number.isInteger(total) ||
          total < 0
        ) {
          throw new Error("Invalid pagination");
        }

        const counts = response.filterCounts;
        if (!counts || !STATUSES.every((item) =>
          Number.isInteger(counts[item]) && counts[item] >= 0
        )) {
          throw new Error("Invalid filter counts");
        }

        setFilterCounts(counts);

        if (page > Math.max(totalPages, 1)) {
          setPage(Math.max(totalPages, 1));
          return;
        }

        setOrders(response.data);

        setPagination({
          total,
          totalPages,
        });
      } catch (err) {
        if (active) {
          setOrders([]);
          setFilterCounts(null);
          setPagination({ total: 0, totalPages: 0 });

          setError(
            getErrorMessage(
              err,
              "Unable to load orders. Please try again."
            )
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchOrders();

    return () => {
      active = false;
    };
  }, [
    page,
    status,
    orderType,
    paymentStatus,
    debouncedSearch,
    refreshKey,
  ]);

  // Fetch restaurant-wide order statistics.
  useEffect(() => {
    let active = true;

    const fetchStats = async () => {
      setStatsLoading(true);
      setStatsError("");

      try {
        const response = await getAdminOrderStats();

        if (!active) return;

        if (!response.success || !response.data) {
          throw new Error("Invalid statistics response");
        }

        setStats(response.data);
      } catch (err) {
        if (active) {
          setStats(null);

          setStatsError(
            getErrorMessage(
              err,
              "Unable to load order statistics."
            )
          );
        }
      } finally {
        if (active) setStatsLoading(false);
      }
    };

    fetchStats();

    return () => {
      active = false;
    };
  }, [refreshKey]);

  const refresh = useCallback(() => {
    setRefreshKey((previous) => previous + 1);
  }, []);

  const changeStatus = (value) => {
    setStatus(value);
    setPage(1);
  };

  const changeOrderType = (value) => {
    setOrderType(value);
    setPage(1);
  };

  const changePaymentStatus = (value) => {
    setPaymentStatus(value);
    setPage(1);
  };

  const resetFilters = () => {
    setStatus("ALL");
    setOrderType("ALL");
    setPaymentStatus("ALL");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  };

  const openAction = (nextAction) => {
    if (actionLock.current) return;

    setMessage("");
    setActionError("");
    setReason("");
    setAction(nextAction);
  };

  const closeAction = () => {
    if (actionLock.current) return;

    setAction(null);
    setReason("");
    setActionError("");
  };

  // Native accessible confirmation dialog.
  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (action && !dialog.open) {
      dialog.showModal();
    } else if (!action && dialog.open) {
      dialog.close();
    }
  }, [action]);

  const submitAction = async (event) => {
    event.preventDefault();

    if (!action || actionLock.current) return;

    if (
      action.type === "cancel" &&
      (!reason.trim() || reason.trim().length > 500)
    ) {
      setActionError(
        "Enter a cancellation reason (1–500 characters)."
      );
      return;
    }

    actionLock.current = true;
    setActionLoading(true);
    setActionError("");

    try {
      let response;

      switch (action.type) {
        case "status":
          response = await updateAdminOrderStatus(
            action.order._id,
            action.status
          );
          break;

        case "payment":
          response = await collectAdminOrderPayment(
            action.order._id
          );
          break;

        case "cancel":
          response = await cancelAdminOrder(
            action.order._id,
            reason.trim()
          );
          break;

        default:
          throw new Error("Invalid action");
      }

      if (!response?.success) {
        throw new Error("Unable to complete action");
      }

      setMessage(
        response.message || "Order updated successfully."
      );

      // Celebrate only a successful cash collection response.
      if (
        action.type === "payment" &&
        action.order.paymentMethod === "CASH" &&
        action.order.paymentStatus === "PENDING"
      ) {
        setCelebration({
          id: `admin-cash-payment-${action.order._id}`,
          amount: Number(action.order.totalAmount),
        });
      }

      setAction(null);
      setReason("");

      refresh();
    } catch (err) {
      setActionError(
        getErrorMessage(
          err,
          "Unable to confirm the update. Close this dialog and refresh before retrying."
        )
      );

      if (err.response?.status === 409) {
        refresh();
      }
    } finally {
      actionLock.current = false;
      setActionLoading(false);
    }
  };

  const searchPending = search.trim() !== debouncedSearch;
  const resultsLoading = loading || searchPending;
  const hasFilters = Boolean(search.trim()) || status !== "ALL" ||
    orderType !== "ALL" || paymentStatus !== "ALL";

  const actionTitle =
    action?.type === "cancel"
      ? "Cancel customer order"
      : action?.type === "payment"
        ? "Confirm cash payment"
        : ACTION_LABELS[action?.status] || "Update order";

  return (
    <section
      className="aom-section"
      id="admin-order-management"
      aria-labelledby="aom-heading"
    >
      <header className="aom-heading">
        <div className="aom-heading-content">
          <div className="aom-eyebrow">
            <ClipboardList size={16} />
            RESTAURANT OPERATIONS
          </div>

          <h2 id="aom-heading">Order Management</h2>

          <p>
            Manage customer orders, track preparation,
            and monitor restaurant payments.
          </p>
        </div>

        <button
          type="button"
          className="aom-btn aom-btn-refresh"
          onClick={refresh}
          disabled={
            loading || statsLoading || actionLoading
          }
        >
          <RefreshCw
            size={17}
            className={
              loading || statsLoading
                ? "aom-spin"
                : ""
            }
          />
          Refresh
        </button>
      </header>

      <AdminOrderAnalytics
        stats={stats}
        loading={statsLoading}
        error={statsError}
      />

      {statsError && (
        <div className="aom-alert aom-alert-error" role="alert">
          <AlertCircle size={18} />
          <span>Statistics could not be refreshed.</span>

          <button type="button" onClick={refresh}>
            Retry
          </button>
        </div>
      )}

      <div className="aom-toolbar">
        <div className="aom-search">
          <Search size={19} />

          <input
            type="search"
            value={search}
            maxLength={100}
            placeholder="Search order ID, customer or phone..."
            aria-label="Search customer orders"
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />
        </div>

        <div className="aom-select-group">
          <select
            value={orderType}
            aria-label="Filter by order type"
            onChange={(event) =>
              changeOrderType(event.target.value)
            }
          >
            <option value="ALL">All order types</option>
            <option value="DINE_IN">Dine-in</option>
            <option value="TAKEAWAY">Takeaway</option>
            <option value="DELIVERY">Delivery</option>
          </select>

          <select
            value={paymentStatus}
            aria-label="Filter by payment status"
            onChange={(event) =>
              changePaymentStatus(event.target.value)
            }
          >
            <option value="ALL">All payments</option>
            <option value="PENDING">Pending</option>
            <option value="PAID">Paid</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>

          <button
            type="button"
            className="aom-btn aom-btn-reset"
            onClick={resetFilters}
          >
            Reset filters
          </button>
        </div>
      </div>

      <div className="aom-status-filters">
        {STATUSES.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={status === item}
            className={`aom-filter ${
              status === item ? "aom-filter-active" : ""
            }`}
            onClick={() => changeStatus(item)}
          >
            {STATUS_LABELS[item]}

            <span>
              {resultsLoading ? "…" : error ? "—" : filterCounts?.[item] ?? "—"}
            </span>
          </button>
        ))}
      </div>

      {message && (
        <div
          className="aom-alert aom-alert-success"
          role="status"
        >
          <CheckCircle2 size={19} />
          <span>{message}</span>

          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setMessage("")}
          >
            <X size={17} />
          </button>
        </div>
      )}

      <div className="aom-results-heading">
        <h3>Customer orders</h3>

        <span role="status">
          {resultsLoading
            ? "Loading..."
            : error
              ? "Orders unavailable"
              : `${pagination.total} ${pagination.total === 1 ? "order" : "orders"} found`}
        </span>
      </div>

      <div aria-busy={resultsLoading}>
        {resultsLoading ? (
          <div className="aom-loading" role="status">
            <RefreshCw size={28} className="aom-spin" />
            <p>Loading customer orders...</p>
          </div>
        ) : error ? (
          <div className="aom-empty" role="alert">
            <AlertCircle size={36} />
            <h3>Unable to load orders</h3>
            <p>{error}</p>

            <button
              type="button"
              className="aom-btn aom-btn-primary"
              onClick={refresh}
            >
              Try again
            </button>
          </div>
        ) : orders.length === 0 ? (
          <div className="aom-empty">
            {hasFilters ? <Search size={42} /> : <ShoppingBag size={42} />}
            <h3>{hasFilters ? "No matching orders" : "No orders yet"}</h3>
            <p>{hasFilters
              ? "Try another customer name, phone number or order reference, or reset your filters."
              : "New customer orders will appear here."}</p>
            {hasFilters && (
              <button type="button" className="aom-btn aom-btn-reset" onClick={resetFilters}>
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="aom-orders-grid">
            {orders.map((order) => (
              <OrderCard
                key={order._id}
                order={order}
                busy={actionLoading}
                onAction={openAction}
              />
            ))}
          </div>
        )}
      </div>

      {!resultsLoading &&
        !error &&
        pagination.totalPages > 1 && (
          <nav
            className="aom-pagination"
            aria-label="Order pagination"
          >
            <button
              type="button"
              disabled={page <= 1 || actionLoading}
              onClick={() =>
                setPage((previous) => previous - 1)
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
              disabled={
                page >= pagination.totalPages ||
                actionLoading
              }
              onClick={() =>
                setPage((previous) => previous + 1)
              }
            >
              Next
              <ChevronRight size={18} />
            </button>
          </nav>
        )}

      <dialog
        ref={dialogRef}
        className="aom-dialog"
        aria-labelledby="aom-dialog-title"
        onCancel={(event) => {
          event.preventDefault();
          closeAction();
        }}
      >
        {action && (
          <form onSubmit={submitAction}>
            <div className="aom-dialog-header">
              <h3 id="aom-dialog-title">
                {actionTitle}
              </h3>

              <button
                type="button"
                aria-label="Close dialog"
                disabled={actionLoading}
                onClick={closeAction}
              >
                <X size={21} />
              </button>
            </div>

            <div className="aom-dialog-order">
              <strong>
                {action.order.customerName}
              </strong>

              <span>
                {action.order.orderNumber}
              </span>

              <h3>
                {formatCurrency(
                  action.order.totalAmount
                )}
              </h3>
            </div>

            {action.type === "cancel" ? (
              <div className="aom-dialog-field">
                <label htmlFor="aom-cancel-reason">
                  Cancellation reason
                </label>

                <textarea
                  id="aom-cancel-reason"
                  value={reason}
                  maxLength={500}
                  rows={4}
                  required
                  disabled={actionLoading}
                  placeholder="Explain why this order is being cancelled..."
                  onChange={(event) =>
                    setReason(event.target.value)
                  }
                />

                <small>{reason.length}/500</small>
              </div>
            ) : action.type === "payment" ? (
              <p className="aom-dialog-description">
                Confirm that the full cash payment has
                been received from the customer. This
                action records payment in the system.
              </p>
            ) : (
              <p className="aom-dialog-description">
                Update order status from{" "}
                <strong>
                  {STATUS_LABELS[action.order.status]}
                </strong>{" "}
                to{" "}
                <strong>
                  {STATUS_LABELS[action.status]}
                </strong>
                ?
              </p>
            )}

            {actionError && (
              <div
                className="aom-alert aom-alert-error"
                role="alert"
              >
                <AlertCircle size={18} />
                {actionError}
              </div>
            )}

            <div className="aom-dialog-actions">
              <button
                type="button"
                className="aom-btn aom-btn-reset"
                disabled={actionLoading}
                onClick={closeAction}
              >
                Go back
              </button>

              <button
                type="submit"
                className={`aom-btn ${
                  action.type === "cancel"
                    ? "aom-btn-danger"
                    : "aom-btn-primary"
                }`}
                disabled={
                  actionLoading ||
                  (action.type === "cancel" &&
                    !reason.trim())
                }
              >
                {actionLoading
                  ? "Processing..."
                  : action.type === "cancel"
                    ? "Confirm cancellation"
                    : action.type === "payment"
                      ? "Confirm payment"
                      : "Confirm update"}
              </button>
            </div>
          </form>
        )}
      </dialog>

      <PaymentCelebration
        key={celebration?.id || "idle"}
        active={Boolean(celebration)}
        celebrationId={celebration?.id}
        amount={celebration?.amount}
        title="Cash Payment Successful!"
        message="Cash payment has been recorded successfully."
        duration={4500}
      />
    </section>
  );
}
