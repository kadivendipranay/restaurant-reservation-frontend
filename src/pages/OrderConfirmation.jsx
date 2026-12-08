//Order confirmation page for ReserveDine application
import { useEffect, useRef, useState } from "react";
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
  ShieldCheck,
} from "lucide-react";

import Navbar from "../components/Navbar";
import PaymentCelebration from "../components/PaymentCelebration";
import { getOrderById } from "../services/orderService";
import { createCheckoutSession } from "../services/paymentService";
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
  const [celebration, setCelebration] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [copyMessage, setCopyMessage] = useState("");

  const [lastUpdated, setLastUpdated] = useState(null);
  const [trackingError, setTrackingError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [visible, setVisible] = useState(!document.hidden);
  const refreshRef = useRef(null);
  const paymentLock = useRef(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const paymentRequest = useRef(null);

  useEffect(() => {
    setPaymentError("");
    setPaymentLoading(false);
    paymentLock.current = false;
    const onPageShow = (event) => {
      if (event.persisted) {
        paymentLock.current = false;
        setPaymentLoading(false);
        refreshRef.current?.();
      }
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      paymentRequest.current?.abort();
      paymentRequest.current = null;
    };
  }, [orderId]);

  useEffect(() => {
    let active = true;
    let timer;
    let controller;
    let inFlight = false;
    let latest = null;
    let blocked = false;
    const terminal = () => ["COMPLETED", "CANCELLED"].includes(latest?.status);
    const schedule = () => {
      clearTimeout(timer);
      if (active && !document.hidden && !terminal() && !blocked) {
        timer = setTimeout(() => loadOrder(), 15000);
      }
    };
    setOrder(null);
    setCelebration(null);
    setLoading(true);
    setError("");
    setTrackingError("");
    setLastUpdated(null);
    setCopyMessage("");

    async function loadOrder(manual = false) {
      if (!active || inFlight || (!manual && document.hidden)) return;
      clearTimeout(timer);
      inFlight = true;
      controller = new AbortController();
      setRefreshing(true);
      if (!latest) { setLoading(true); setError(""); }
      try {
        const response = await getOrderById(orderId, {
          signal: controller.signal, timeout: 12000,
        });
        if (!active) return;
        if (!response?.success || !response.data || !Array.isArray(response.data.items) || !STATUS_LABELS[response.data.status]) {
          throw new Error("Invalid order response.");
        }
        const nextOrder = response.data;
        if (
          latest?.paymentStatus === "PENDING" &&
          latest.paymentMethod === "CASH" &&
          nextOrder.paymentMethod === "CASH" &&
          nextOrder.paymentStatus === "PAID" &&
          String(latest._id) === String(nextOrder._id) &&
          String(nextOrder._id) === orderId
        ) {
          setCelebration({ orderId, amount: nextOrder.totalAmount });
        }
        if (nextOrder.paymentStatus !== "PAID") setCelebration(null);
        latest = nextOrder;
        blocked = false;
        setOrder(latest);
        setLastUpdated(new Date());
        setTrackingError("");
        setError("");
      } catch (err) {
        if (!active) return;
        const status = err.response?.status;
        const message = err.response?.data?.message || "Unable to refresh order. Please try again.";
        if ([401, 403, 404].includes(status)) {
          blocked = true;
          latest = null;
          setOrder(null);
          setError(message);
        } else if (latest) {
          setTrackingError("Connection interrupted. Showing last known status; retrying automatically.");
        } else {
          setError(message);
        }
      } finally {
        inFlight = false;
        if (active) {
          setLoading(false);
          setRefreshing(false);
          schedule();
        }
      }
    }
    const onVisibility = () => {
      setVisible(!document.hidden);
      clearTimeout(timer);
      if (!document.hidden && !terminal() && !blocked) loadOrder();
    };
    refreshRef.current = () => loadOrder(true);
    document.addEventListener("visibilitychange", onVisibility);
    loadOrder(true);
    return () => {
      active = false;
      clearTimeout(timer);
      controller?.abort();
      refreshRef.current = null;
      document.removeEventListener("visibilitychange", onVisibility);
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
  const isPaid = order?.paymentStatus === "PAID";
  const isRefunded = order?.paymentStatus === "REFUNDED";
  const isStripePayment = order?.paymentMethod === "ONLINE" &&
    order?.paymentProvider === "STRIPE";
  const canResumePayment = isStripePayment && order?.status === "PLACED" &&
    order?.paymentStatus === "PENDING";
  const canRetryPayment = isStripePayment && order?.status === "PLACED" &&
    order?.paymentStatus === "FAILED";
  const canOpenCheckout = canResumePayment || canRetryPayment;

  async function openCheckout() {
    if (!canOpenCheckout || trackingError || paymentLock.current) return;
    paymentLock.current = true;
    setPaymentLoading(true);
    setPaymentError("");
    const controller = new AbortController();
    paymentRequest.current = controller;
    let redirecting = false;
    try {
      const response = await createCheckoutSession(orderId, {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (response?.success !== true || response.data?.orderId !== orderId) {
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
        setPaymentError(err.response?.data?.message ||
          "Unable to open secure checkout. Refresh your order and try again.");
        refreshRef.current?.();
      }
    } finally {
      if (!controller.signal.aborted && !redirecting) {
        paymentLock.current = false;
        setPaymentLoading(false);
      }
    }
  }

  const paymentClass = isRefunded ? "refunded" : isPaid ? "paid" : isCancelled ? "cancelled" : order?.paymentStatus === "FAILED" ? "failed" : "pending";
  const paymentMessage = {
    paid: "Payment received successfully.",
    pending: canResumePayment ? "Your order is saved. Resume secure checkout, or check payment status first if you already paid." : "Payment is awaiting collection or confirmation.",
    failed: canRetryPayment ? "Payment was unsuccessful. You can retry using the same order." : "Payment was unsuccessful.",
    refunded: "Your payment has been refunded.",
    cancelled: "This order has been cancelled.",
  }[paymentClass];

  return (
    <div className="rd-confirmation">
      <Navbar />
      <PaymentCelebration
        active={Boolean(celebration?.orderId === orderId && order?.paymentMethod === "CASH" && order?.paymentStatus === "PAID" && !error)}
        celebrationId={celebration ? `customer-payment-${celebration.orderId.toLowerCase()}` : null}
        amount={celebration?.amount}
        title="Payment Successful!"
        message="Your cash payment has been confirmed. Thank you for choosing ReserveDine."
        duration={4500}
      />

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
                aria-live="polite"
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
                    onClick={() => refreshRef.current?.()}
                    disabled={refreshing}
                    aria-label="Refresh order status"
                  >
                    <RefreshCw size={17} className={refreshing ? "rd-oc-spinner" : ""} />
                    {refreshing ? "Updating..." : "Refresh"}
                  </button>
                </div>

                <div className="rd-oc-tracking" role="status">
                  <span className="rd-oc-tracking-label">
                    <span className={`rd-oc-live-dot ${trackingError || !visible || order.status === "COMPLETED" ? "rd-oc-live-paused" : ""}`} />
                    {order.status === "COMPLETED" ? "Tracking completed" : trackingError ? "Reconnecting" : visible ? "Automatic tracking · every 15 seconds" : "Tracking paused"}
                  </span>
                  {lastUpdated && <small>Last updated: {lastUpdated.toLocaleTimeString("en-IN")}</small>}
                  {trackingError && <small className="rd-oc-tracking-warning">{trackingError}</small>}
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
                      {isPaid ? "Total paid" : isCancelled || isRefunded ? "Order total" : "Total payable"}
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

                <div className={`rd-oc-payment rd-oc-payment-${paymentClass}`}>
                  {isPaid ? <CheckCircle2 size={28} /> : <Banknote size={28} />}

                  <div>
                    <strong>
                      {order.paymentMethod === "CASH"
                        ? "Cash payment"
                        : "Online payment"}
                    </strong>

                    <span className="rd-oc-payment-status">{order.paymentStatus}</span>
                    <small>{paymentMessage}</small>
                  </div>
                </div>
                {(canOpenCheckout || paymentLoading) && (
                  <div className="rd-oc-retry-payment">
                    <button type="button" className="rd-oc-button rd-oc-retry-button"
                      onClick={openCheckout} disabled={paymentLoading || !canOpenCheckout || !!trackingError}
                      aria-busy={paymentLoading}>
                      <RefreshCw size={19} className={paymentLoading ? "rd-oc-spinner" : ""} />
                      {paymentLoading ? "Opening secure checkout..." : `${canResumePayment ? "Resume Payment" : "Retry Payment"} · ${formatPrice(order.totalAmount)}`}
                      {!paymentLoading && <ArrowRight size={18} />}
                    </button>
                    <small className="rd-oc-secure-note"><ShieldCheck size={15} /> Secure payment powered by Stripe</small>
                  </div>
                )}
                {canResumePayment && !paymentLoading && (
                  <div className="rd-oc-retry-payment">
                    <Link className="rd-oc-secondary" to={`/payment-cancelled?orderId=${encodeURIComponent(orderId)}`}>
                      Check payment status <ArrowRight size={18} />
                    </Link>
                  </div>
                )}
                {isStripePayment && isPaid && !paymentLoading && (
                  <div className="rd-oc-retry-payment">
                    <Link className="rd-oc-button" to={`/payment-success?orderId=${encodeURIComponent(orderId)}`}>
                      <ShieldCheck size={19} /> View Payment <ArrowRight size={18} />
                    </Link>
                  </div>
                )}
                {paymentError && !isPaid && <p className="rd-oc-payment-error" role="alert">{paymentError}</p>}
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
