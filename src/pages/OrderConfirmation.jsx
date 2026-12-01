
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  CheckCircle2,
  Clock3,
  ShoppingBag,
  Banknote,
  ReceiptText,
  RefreshCw,
  Copy,
  ArrowRight,
  AlertCircle,
} from "lucide-react";

import Navbar from "../components/Navbar";
import { getOrderById } from "../services/orderService";
import "../styles/OrderConfirmation.css";

const ORDER_TYPES = {
  DINE_IN: "Dine-in",
  TAKEAWAY: "Takeaway",
  DELIVERY: "Delivery",
};

const STATUS_LABELS = {
  PLACED: "Placed",
  CONFIRMED: "Confirmed",
  PREPARING: "Preparing",
  READY: "Ready",
  OUT_FOR_DELIVERY: "Out for delivery",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const formatPrice = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(amount ?? 0);

export default function OrderConfirmation() {
  const { orderId } = useParams();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [copyMessage, setCopyMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadOrder() {
      setLoading(true);
      setError("");

      try {
        const response = await getOrderById(orderId);

        if (!response.success || !response.data) {
          throw new Error(
            response.message || "Order not found."
          );
        }

        if (active) {
          setOrder(response.data);
        }
      } catch (err) {
        if (active) {
          setOrder(null);

          setError(
            err.response?.data?.message ||
              err.message ||
              "Unable to retrieve your order."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadOrder();

    return () => {
      active = false;
    };
  }, [orderId, retry]);

  async function copyOrderNumber() {
    try {
      await navigator.clipboard.writeText(order.orderNumber);
      setCopyMessage("Order number copied!");
    } catch {
      setCopyMessage("Unable to copy. Please copy manually.");
    }
  }

  const steps = [
    "PLACED",
    "CONFIRMED",
    "PREPARING",
    "READY",
    ...(order?.orderType === "DELIVERY"
      ? ["OUT_FOR_DELIVERY"]
      : []),
    "COMPLETED",
  ];

  const currentStep = steps.indexOf(order?.status);
  const isCancelled = order?.status === "CANCELLED";

  return (
    <div className="rd-confirmation">
      <Navbar />

      <main className="rd-oc-main">
        {loading ? (
          <section
            className="rd-oc-panel rd-oc-centered"
            role="status"
          >
            <RefreshCw
              className="rd-oc-spinner"
              size={36}
            />
            <h2>Retrieving your order...</h2>
            <p>Please wait a moment.</p>
          </section>
        ) : error || !order ? (
          <section className="rd-oc-panel rd-oc-centered">
            <AlertCircle size={48} />

            <h2>Unable to load order</h2>

            <p role="alert">
              {error || "Order not found."}
            </p>

            <button
              className="rd-oc-button"
              onClick={() => setRetry((value) => value + 1)}
            >
              Try again
            </button>

            <Link
              className="rd-oc-secondary"
              to="/food-recommendations"
            >
              Return to menu
            </Link>
          </section>
        ) : (
          <>
            {/* Confirmation hero */}
            <section className="rd-oc-panel rd-oc-hero">
              <div
                className={`rd-oc-success-icon ${
                  isCancelled ? "rd-oc-cancelled" : ""
                }`}
              >
                {isCancelled ? (
                  <AlertCircle size={42} />
                ) : (
                  <CheckCircle2 size={42} />
                )}
              </div>

              <span className="rd-oc-kicker">
                RESERVEDINE · ORDER DETAILS
              </span>

              <h1>
                {isCancelled
                  ? "Order cancelled"
                  : "Thank you for your order!"}
              </h1>

              <p>
                {isCancelled
                  ? "This order has been cancelled."
                  : `Thank you, ${order.customerName}. Your order has been received.`}
              </p>

              <span
                className={`rd-oc-status ${
                  isCancelled ? "rd-oc-status-cancelled" : ""
                }`}
              >
                {STATUS_LABELS[order.status] || order.status}
              </span>

              <div className="rd-oc-reference">
                <small>ORDER REFERENCE</small>

                <div className="rd-oc-reference-row">
                  <strong>{order.orderNumber}</strong>

                  <button
                    type="button"
                    onClick={copyOrderNumber}
                    aria-label="Copy order number"
                    title="Copy order number"
                  >
                    <Copy size={18} />
                  </button>
                </div>

                {copyMessage && (
                  <small role="status">{copyMessage}</small>
                )}
              </div>

              <small className="rd-oc-date">
                Ordered on{" "}
                {new Date(order.createdAt).toLocaleString(
                  "en-IN",
                  {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }
                )}
              </small>
            </section>

            {/* Order progress */}
            {!isCancelled && (
              <section className="rd-oc-panel">
                <div className="rd-oc-heading">
                  <h2>Order progress</h2>

                  <button
                    className="rd-oc-refresh"
                    onClick={() =>
                      setRetry((value) => value + 1)
                    }
                    aria-label="Refresh order status"
                  >
                    <RefreshCw size={17} />
                    Refresh
                  </button>
                </div>

                <div className="rd-oc-timeline">
                  {steps.map((step, index) => (
                    <div
                      key={step}
                      className={`rd-oc-step ${
                        index <= currentStep
                          ? "rd-oc-step-active"
                          : ""
                      }`}
                      aria-current={
                        index === currentStep
                          ? "step"
                          : undefined
                      }
                    >
                      <div className="rd-oc-step-icon">
                        {index <= currentStep ? (
                          <CheckCircle2 size={23} />
                        ) : (
                          <Clock3 size={23} />
                        )}
                      </div>

                      <span>{STATUS_LABELS[step]}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <div className="rd-oc-grid">
              {/* Food items */}
              <section className="rd-oc-panel">
                <h2>
                  <ReceiptText size={23} />
                  Order summary
                </h2>

                {order.items.map((food) => (
                  <div
                    className="rd-oc-food"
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
                          !event.currentTarget.dataset.fallback
                        ) {
                          event.currentTarget.dataset.fallback =
                            "1";

                          event.currentTarget.src =
                            "/images/food-spread.avif";
                        }
                      }}
                    />

                    <div className="rd-oc-food-info">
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

                <div className="rd-oc-bill">
                  <div>
                    <span>Item subtotal</span>
                    <strong>
                      {formatPrice(order.subtotal)}
                    </strong>
                  </div>

                  <div>
                    <span>Tax</span>
                    <strong>
                      {formatPrice(order.tax)}
                    </strong>
                  </div>

                  <div>
                    <span>Delivery charge</span>
                    <strong>
                      {formatPrice(order.deliveryCharge)}
                    </strong>
                  </div>

                  <div className="rd-oc-total">
                    <span>
                      {isCancelled
                        ? "Order total"
                        : "Total payable"}
                    </span>

                    <strong>
                      {formatPrice(order.totalAmount)}
                    </strong>
                  </div>
                </div>
              </section>

              {/* Customer and payment information */}
              <section className="rd-oc-panel">
                <h2>
                  <ShoppingBag size={23} />
                  Order information
                </h2>

                <div className="rd-oc-details">
                  <div>
                    <small>Customer name</small>
                    <strong>{order.customerName}</strong>
                  </div>

                  <div>
                    <small>Mobile number</small>
                    <strong>{order.phone}</strong>
                  </div>

                  <div>
                    <small>Order type</small>
                    <strong>
                      {ORDER_TYPES[order.orderType]}
                    </strong>
                  </div>

                  {order.orderType === "DELIVERY" && (
                    <div>
                      <small>Delivery address</small>
                      <strong>
                        {order.deliveryAddress},{" "}
                        {order.pincode}
                      </strong>
                    </div>
                  )}

                  {order.specialInstructions && (
                    <div>
                      <small>Cooking instructions</small>
                      <strong>
                        {order.specialInstructions}
                      </strong>
                    </div>
                  )}

                  {isCancelled &&
                    order.cancellationReason && (
                      <div>
                        <small>Cancellation reason</small>
                        <strong>
                          {order.cancellationReason}
                        </strong>
                      </div>
                    )}
                </div>

                <div className="rd-oc-payment">
                  <Banknote size={28} />

                  <div>
                    <strong>
                      {order.paymentMethod === "CASH"
                        ? "Cash payment"
                        : "Online payment"}
                    </strong>

                    <small>
                      Payment status: {order.paymentStatus}
                    </small>
                  </div>
                </div>
              </section>
            </div>

            <section className="rd-oc-actions">
              <Link
                className="rd-oc-button"
                to="/food-recommendations"
              >
                Continue exploring
                <ArrowRight size={19} />
              </Link>

              <Link
                className="rd-oc-secondary"
                to="/user"
              >
                Go to dashboard
              </Link>

              <p>Thank you for choosing ReserveDine.</p>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
