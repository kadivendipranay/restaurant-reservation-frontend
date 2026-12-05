// Checkout.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";
import Navbar from "../components/Navbar";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import {
  previewOrder,
  placeOrder,
} from "../services/orderService";
import { createCheckoutSession } from "../services/paymentService";
import "../styles/Checkout.css";

const checkoutCurrency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatCheckoutPrice(amount) {
  return checkoutCurrency.format(amount);
}

const MODES = [
  {
    name: "Dine-in",
    value: "DINE_IN",
    icon: "🍽️",
    description: "Enjoy your meal at the restaurant",
  },
  {
    name: "Takeaway",
    value: "TAKEAWAY",
    icon: "🥡",
    description: "Collect your meal at the counter",
  },
  {
    name: "Delivery",
    value: "DELIVERY",
    icon: "🛵",
    description: "Request delivery to your address",
  },
];

const ORDER_ID = /^[a-f0-9]{24}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// JWT claims are used only to namespace browser recovery, not authorization.
function recoveryKey(token) {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(payload));
    const id = claims.userId || claims.id || claims._id;
    return ORDER_ID.test(id || "") ? `reservedine.checkout.v1.${id}` : null;
  } catch { return null; }
}

function readRecovery(key) {
  if (!key) return { blocked: true };
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const record = JSON.parse(raw);
    if (!UUID.test(record.key || "") ||
        (record.orderId ? !ORDER_ID.test(record.orderId) : !record.orderData)) {
      return { blocked: true };
    }
    return record;
  } catch { return { blocked: true }; }
}

export default function Checkout() {
  const { token } = useAuth();
  const key = recoveryKey(token);
  // Remount on account changes so recovery state cannot cross accounts.
  return <CheckoutContent key={key || "unavailable"} storageKey={key} />;
}

function CheckoutContent({ storageKey }) {
  const {
    cartItems,
    cartCount,
    addToCart,
    decreaseQuantity,
    clearCart,
  } = useCart();

  const location = useLocation();
  const navigate = useNavigate();
  const [mode, setMode] = useState(() =>
    MODES.some((m) => m.name === location.state?.orderType)
      ? location.state.orderType
      : "Takeaway"
  );

  const [details, setDetails] = useState({
    name: "",
    phone: "",
    address: "",
    pin: "",
    notes: "",
  });

  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [recovery, setRecovery] = useState(() => readRecovery(storageKey));
  const savedOrderId = recovery?.orderId || null;
  const uncertainOrder = Boolean(recovery && !savedOrderId);

  const persistRecovery = (record) => {
    if (!storageKey) throw new Error("Checkout recovery is unavailable.");
    sessionStorage.setItem(storageKey, JSON.stringify(record));
    setRecovery(record);
  };

  const openSavedOrder = () => {
    if (!savedOrderId || submittingRef.current) return;
    try {
      sessionStorage.removeItem(storageKey);
      setRecovery(null);
      navigate(`/order-confirmation/${encodeURIComponent(savedOrderId)}`, { replace: true });
    } catch {
      setError("Unable to clear checkout recovery. Open My Orders to view your order.");
    }
  };
  const [summary, setSummary] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  const submittingRef = useRef(false);

  const orderType = MODES.find(
    (item) => item.name === mode
  ).value;

  const items = useMemo(
    () =>
      cartItems.map((food) => ({
        foodId: food.id,
        quantity: food.quantity,
      })),
    [cartItems]
  );

  const previewKey = JSON.stringify({ items, orderType });

  const validSummary =
    summary?.key === previewKey ? summary.data : null;

  // Fetch authoritative prices from the backend
  useEffect(() => {
    if (!items.length || recovery) {
      setSummary(null);
      setPreviewLoading(false);
      setPreviewError("");
      return;
    }

    const controller = new AbortController();

    setPreviewLoading(true);
    setPreviewError("");
    setSummary(null);

    const timer = setTimeout(async () => {
      try {
        const response = await previewOrder(
          { items, orderType },
          { signal: controller.signal }
        );

        if (!response.success || !Array.isArray(response.data?.items) ||
            !["subtotal", "tax", "deliveryCharge", "totalAmount"].every(
              (key) => Number.isFinite(response.data[key]) && response.data[key] >= 0
            )) {
          throw new Error(
            response.message || "Unable to calculate order."
          );
        }

        if (!controller.signal.aborted) {
          setSummary({
            key: previewKey,
            data: response.data,
          });
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setPreviewError(
            err.response?.data?.message ||
              err.message ||
              "Unable to calculate order. Please try again."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setPreviewLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [items, orderType, previewKey, retryCount, recovery]);

  const update = (event) => {
    const { name, value } = event.target;

    const sanitized = name === "phone" || name === "pin"
      ? value.replace(/\D/g, "").slice(0, name === "phone" ? 10 : 6)
      : value;

    setDetails((previous) => ({
      ...previous,
      [name]: sanitized,
    }));

    setError("");
  };

  const redirectToStripe = async (orderId) => {
    try {
      const response = await createCheckoutSession(orderId);
      const url = new URL(response.data.checkoutUrl);
      if (url.origin !== "https://checkout.stripe.com" || url.username || url.password) {
        throw new Error("Invalid payment redirect");
      }
      window.location.assign(url.href);
    } catch (err) {
      setError(err.response?.data?.message ||
        "Your order is saved, but payment could not be opened. Retry payment for this order only.");
    }
  };

  // A retry always sends the original payload and original UUID.
  const sendOrder = async (record, fresh = false) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError("");
    try {
      const response = await placeOrder(record.orderData, record.key);
      const order = response.data;
      if (!response.success || !ORDER_ID.test(order?._id || "") ||
          typeof response.reused !== "boolean") {
        throw new Error("Order response could not be verified.");
      }
      // Replace personal request details with the confirmed order reference.
      persistRecovery({ key: record.key, orderId: order._id });
      // Only clear on a fresh, non-replayed submission. Recovery must not
      // erase items the customer may have added after the original request.
      if (fresh && !response.reused) clearCart();
      if (fresh && !response.reused && order.paymentMethod === "ONLINE" &&
          order.status === "PLACED" && order.paymentStatus === "PENDING") {
        await redirectToStripe(order._id);
      } else {
        // Use the confirmation page to determine the current payment action.
        sessionStorage.removeItem(storageKey);
        setRecovery(null);
        navigate(`/order-confirmation/${encodeURIComponent(order._id)}`, { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.message ||
        "Order could not be confirmed. Retry the original request or check My Orders.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const retryOrder = () => {
    if (recovery?.orderData && !recovery.blocked) sendOrder(recovery);
  };

  // Explicitly abandon only after the customer checks order history.
  const abandonRecovery = () => {
    if (submittingRef.current || !storageKey) return;
    if (!window.confirm("Have you checked My Orders? Starting a new checkout could create a duplicate if the previous request succeeded.")) return;
    try {
      sessionStorage.removeItem(storageKey);
      setRecovery(null);
      setError("");
    } catch { setError("Unable to reset checkout recovery."); }
  };

  const submit = async (event) => {
    event.preventDefault();

    if (submittingRef.current || savedOrderId || uncertainOrder) return;

    setError("");

    if (!cartCount) {
      return setError("Your bag is empty.");
    }

    if (!validSummary || previewLoading) {
      return setError("Please wait for the order summary.");
    }

    if (!details.name.trim() || details.name.trim().length > 100) {
      return setError("Please enter your full name (up to 100 characters).");
    }

    if (!/^[6-9]\d{9}$/.test(details.phone.trim())) {
      return setError(
        "Enter a valid 10-digit Indian mobile number."
      );
    }

    if (
      mode === "Delivery" &&
      (!details.address.trim() || details.address.trim().length > 500 ||
        !/^[1-9]\d{5}$/.test(details.pin.trim()))
    ) {
      return setError(
        "Enter your complete delivery address and a valid six-digit PIN code."
      );
    }

    if (details.notes.trim().length > 500) {
      return setError("Cooking instructions must be 500 characters or fewer.");
    }

    const orderData = {
      items,
      orderType,
      customerName: details.name.trim(),
      phone: details.phone.trim(),
      paymentMethod,
      specialInstructions: details.notes.trim(),

      ...(mode === "Delivery"
        ? {
            deliveryAddress: details.address.trim(),
            pincode: details.pin.trim(),
          }
        : {}),
    };

    try {
      // Persist before making any network request. Fail closed if storage fails.
      const existing = readRecovery(storageKey);
      if (existing) {
        setRecovery(existing);
        return;
      }
      const record = { key: crypto.randomUUID(), orderData };
      persistRecovery(record);
      await sendOrder(record, true);
    } catch {
      setError("Unable to save checkout recovery. No new order was submitted. Check browser storage and try again.");
    }
  };


  return (
    <div className="rd-checkout">
      <Navbar />

      <main className="rd-co-main">
        <Link
          className="rd-co-back"
          to="/food-recommendations?cart=1"
        >
          ← Back to your bag
        </Link>

        <header className="rd-co-hero">
          <span>RESERVEDINE · YOUR NEXT MEAL</span>
          <h1>Make it delicious.</h1>
          <p>Choose how you would like to enjoy your meal.</p>
        </header>

        {savedOrderId || uncertainOrder ? (
          <section className="rd-co-panel rd-co-empty rd-co-recovery">
            <h2>{savedOrderId ? "Your order is saved" : "Recover your checkout"}</h2>
            <p>{savedOrderId ? "View your existing order to check its payment status or continue payment." : recovery?.blocked ? "Checkout recovery is unavailable. Check My Orders before starting another checkout." : "Your previous request may have succeeded. Retry the original request safely using the same checkout key."}</p>
            {error && <p className="rd-co-error" role="alert">{error}</p>}
            {savedOrderId ? (
              <button type="button" className="rd-co-button" disabled={submitting} onClick={openSavedOrder}>View saved order</button>
            ) : recovery?.orderData && !recovery.blocked ? (
              <button type="button" className="rd-co-button" disabled={submitting} onClick={retryOrder}>{submitting ? "Checking your order…" : "Retry original checkout"}</button>
            ) : null}
            <Link className="rd-co-back" to="/my-orders">View My Orders →</Link>
            {!savedOrderId && storageKey && <button type="button" className="rd-co-button" disabled={submitting} onClick={abandonRecovery}>Start a new checkout after checking orders</button>}
          </section>
        ) : !cartCount ? (
          <section className="rd-co-panel rd-co-empty">
            <h2>Your bag is empty</h2>
            <p>Explore our menu to find something delicious.</p>

            <Link
              className="rd-co-button"
              to="/food-recommendations"
            >
              Explore menu
            </Link>
          </section>
        ) : (
          <form
            className="rd-co-grid"
            onSubmit={submit}
            noValidate
            aria-busy={submitting}
          >
            <div className="rd-co-fields">
              {/* Meal preference */}
              <section className="rd-co-panel">
                <h2>01. Meal preference</h2>

                <div className="rd-co-modes">
                  {MODES.map((item) => (
                    <button
                      type="button"
                      key={item.name}
                      disabled={submitting}
                      aria-pressed={mode === item.name}
                      onClick={() => {
                        setMode(item.name);
                        setError("");
                      }}
                    >
                      <span aria-hidden="true">
                        {item.icon}
                      </span>

                      <strong>{item.name}</strong>
                      <small>{item.description}</small>
                    </button>
                  ))}
                </div>
              </section>

              {/* Customer details */}
              <section className="rd-co-panel">
                <h2>02. Customer details</h2>

                <div className="rd-co-inputs">
                  <label>
                    Full name
                    <input
                      name="name"
                      autoComplete="name"
                      value={details.name}
                      onChange={update}
                      disabled={submitting}
                      required
                      maxLength={100}
                      placeholder="Your full name"
                    />
                  </label>

                  <label>
                    Mobile number
                    <input
                      name="phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      value={details.phone}
                      onChange={update}
                      disabled={submitting}
                      required
                      maxLength={10}
                      placeholder="10-digit mobile number"
                    />
                  </label>
                </div>

                {mode === "Delivery" && (
                  <div className="rd-co-inputs">
                    <label className="rd-co-wide">
                      Delivery address
                      <textarea
                        name="address"
                        autoComplete="street-address"
                        value={details.address}
                        onChange={update}
                        disabled={submitting}
                        required
                        maxLength={500}
                        rows={3}
                        placeholder="House number, street, area and city"
                      />
                    </label>

                    <label>
                      PIN code
                      <input
                        name="pin"
                        inputMode="numeric"
                        autoComplete="postal-code"
                        value={details.pin}
                        onChange={update}
                        disabled={submitting}
                        required
                        maxLength={6}
                        placeholder="6-digit PIN code"
                      />
                    </label>
                  </div>
                )}

                <label>
                  Cooking instructions (optional)
                  <textarea
                    name="notes"
                    value={details.notes}
                    onChange={update}
                    disabled={submitting}
                    maxLength={500}
                    rows={3}
                    placeholder="Less spicy, no onions, etc."
                  />
                </label>

                <small className="rd-co-muted">
                  Requests are subject to restaurant confirmation.
                </small>
              </section>

              {/* Payment */}
              <section className="rd-co-panel">
                <h2>03. Payment</h2>

                <div className="rd-co-payment-options" role="group" aria-label="Payment method">
                  {[
                    { value: "CASH", icon: "💵", title: "Cash payment", description: mode === "Delivery" ? "Pay when your food is delivered." : mode === "Takeaway" ? "Pay when you collect your order." : "Pay at the restaurant." },
                    { value: "ONLINE", icon: "💳", title: "Online payment", description: "Pay by card on secure Stripe Checkout (test mode)." },
                  ].map((option) => (
                    <button key={option.value} type="button" className="rd-co-payment-option"
                      aria-pressed={paymentMethod === option.value}
                      disabled={submitting || !!savedOrderId || uncertainOrder}
                      onClick={() => { setPaymentMethod(option.value); setError(""); }}>
                      <span className="rd-co-payment-icon" aria-hidden="true">{option.icon}</span>
                      <span className="rd-co-payment-copy"><strong>{option.title}</strong><small>{option.description}</small></span>
                      <span className="rd-co-payment-radio" aria-hidden="true" />
                    </button>
                  ))}
                </div>
                <small className="rd-co-muted">{paymentMethod === "ONLINE" ? "Test payments only. Card details are entered on Stripe, not ReserveDine." : "No online payment is required."}</small>
              </section>
            </div>

            {/* Order summary */}
            <aside className="rd-co-panel rd-co-summary">
              <span className="rd-co-kicker">
                FRESH FROM OUR KITCHEN
              </span>

              <h2>Your order</h2>

              <p>
                {cartCount}{" "}
                {cartCount === 1 ? "item" : "items"} · {mode}
              </p>

              {cartItems.map((food) => {
                const serverItem = validSummary?.items?.find(
                  (item) => item.foodId === food.id
                );

                return (
                  <div
                    className="rd-co-item"
                    key={food.id}
                  >
                    <img
                      src={food.image}
                      alt=""
                      loading="lazy"
                      onError={(e) => {
                        if (!e.currentTarget.dataset.fallback) {
                          e.currentTarget.dataset.fallback = "1";
                          e.currentTarget.src =
                            "/images/food-spread.avif";
                        }
                      }}
                    />

                    <div className="rd-co-item-info">
                      <strong>{food.name}</strong>

                      <small>
                        {formatCheckoutPrice(
                          serverItem?.price ?? food.price
                        )}{" "}
                        each
                      </small>

                      <div className="rd-co-qty">
                        <button
                          type="button"
                          disabled={submitting}
                          aria-label={`Remove one ${food.name}`}
                          onClick={() => {
                            decreaseQuantity(food.id);
                            setError("");
                          }}
                        >
                          −
                        </button>

                        <span>{food.quantity}</span>

                        <button
                          type="button"
                          disabled={
                            submitting || food.quantity >= 99
                          }
                          aria-label={`Add one ${food.name}`}
                          onClick={() => {
                            addToCart(food.id);
                            setError("");
                          }}
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <strong>
                      {formatCheckoutPrice(
                        serverItem?.itemTotal ??
                          food.totalPrice
                      )}
                    </strong>
                  </div>
                );
              })}

              {previewLoading && (
                <p className="rd-co-notice" role="status">
                  Calculating your order...
                </p>
              )}

              {previewError && (
                <div className="rd-co-error" role="alert">
                  <p>{previewError}</p>

                  <button
                    type="button"
                    className="rd-co-button"
                    disabled={submitting || previewLoading}
                    onClick={() => {
                      setPreviewError("");
                      setSummary(null);
                      setRetryCount((count) => count + 1);
                    }}
                  >
                    Retry
                  </button>
                </div>
              )}

              {validSummary && (
                <div className="rd-co-bill">
                  <div>
                    <span>Item subtotal</span>
                    <strong>
                      {formatCheckoutPrice(validSummary.subtotal)}
                    </strong>
                  </div>

                  <div>
                    <span>Tax</span>
                    <strong>
                      {formatCheckoutPrice(validSummary.tax)}
                    </strong>
                  </div>

                  <div>
                    <span>Delivery fee</span>
                    <strong>
                      {formatCheckoutPrice(validSummary.deliveryCharge)}
                    </strong>
                  </div>

                  <div className="rd-co-total">
                    <span>Total payable</span>
                    <strong>
                      {formatCheckoutPrice(
                        validSummary.totalAmount
                      )}
                    </strong>
                  </div>
                </div>
              )}

              {error && (
                <p className="rd-co-error" role="alert">
                  {error}
                </p>
              )}


                  <button
  className="rd-co-button"
  type="submit"
  disabled={
    submitting ||
    previewLoading ||
    !validSummary
  }
>
  {submitting
    ? paymentMethod === "ONLINE"
      ? "Preparing secure payment..."
      : "Placing your order..."
    : previewLoading
    ? "Calculating total..."
    : validSummary
    ? `${
        paymentMethod === "ONLINE"
          ? "Proceed to payment"
          : "Place order"
      } · ${formatCheckoutPrice(validSummary.totalAmount)} →`
    : paymentMethod === "ONLINE"
    ? "Proceed to payment"
    : "Place order"}
</button>

              <small className="rd-co-muted">
                🔒 Secure checkout · Server-verified pricing
              </small>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}
