import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  CreditCard,
} from "lucide-react";

import Navbar from "../components/Navbar";
import PaymentCelebration from "../components/PaymentCelebration";
import { getPaymentStatus } from "../services/paymentService";
import "../styles/PaymentSuccess.css";

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});

const WAIT_MS = 5000;
const MAX_WAIT_MS = 120000;

const validId = (id) =>
  /^[a-f0-9]{24}$/i.test(id || "");

function PaymentResult({ orderId }) {
  const [attempt, setAttempt] = useState(0);

  const [view, setView] = useState({
    kind: "loading",
    data: null,
  });

  // ========================================
  // SERVER-SIDE PAYMENT VERIFICATION
  // ========================================

  useEffect(() => {
    if (!validId(orderId)) return;

    let active = true;
    let timer;

    const controller = new AbortController();
    const deadline = Date.now() + MAX_WAIT_MS;

    setView({
      kind: "loading",
      data: null,
    });

    async function check() {
      try {
        const response = await getPaymentStatus(
          orderId,
          {
            signal: controller.signal,
            timeout: 10000,
          }
        );

        if (!active) return;

        const data = response.data;

        if (data.paymentMethod !== "ONLINE") {
          setView({
            kind: "invalid",
            data: null,
          });

          return;
        }

        const kind = {
          PAID: "paid",
          FAILED: "failed",
          REFUNDED: "refunded",
          PENDING: "pending",
        }[data.paymentStatus];

        const waiting =
          kind === "pending" &&
          Date.now() + WAIT_MS < deadline;

        setView({
          kind,
          data,
          waiting,
        });

        if (waiting) {
          timer = setTimeout(check, WAIT_MS);
        }
      } catch (error) {
        if (!active) return;

        const status = error.response?.status;

        const terminal = [
          400,
          401,
          403,
          404,
        ].includes(status);

        const waiting =
          !terminal &&
          Date.now() + WAIT_MS < deadline;

        setView({
          kind: terminal ? "unavailable" : "error",
          data: null,
          waiting,
        });

        if (waiting) {
          timer = setTimeout(check, WAIT_MS);
        }
      }
    }

    check();

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [orderId, attempt]);

  const { kind, data, waiting } = validId(orderId)
    ? view
    : {
        kind: "invalid",
        data: null,
      };

  // ========================================
  // PAYMENT CELEBRATION
  // ========================================

  const isVerifiedPaid =
    kind === "paid" &&
    data?.paymentMethod === "ONLINE" &&
    data?.paymentStatus === "PAID";

  const celebrationId = isVerifiedPaid
    ? `customer-payment-${orderId.toLowerCase()}`
    : null;

  // ========================================
  // PAYMENT STATUS MESSAGES
  // ========================================

  const copy = {
    loading: [
      "Verifying your payment",
      "Please wait while we check your order securely.",
    ],

    paid: [
      "Payment successful!",
      "Thank you for choosing ReserveDine. Your payment has been verified.",
    ],

    pending: [
      "Payment confirmation pending",
      "Your order is saved. Please do not pay again while confirmation is pending.",
    ],

    failed: [
      "Payment not completed",
      "Your order is saved. View your order to check available payment options.",
    ],

    refunded: [
      "Payment refunded",
      "The backend reports that this order payment has been refunded.",
    ],

    invalid: [
      "Invalid payment link",
      "This link does not identify a valid online payment.",
    ],

    unavailable: [
      "Payment unavailable",
      "We could not access this order. Check your account and My Orders.",
    ],

    error: [
      "Unable to verify payment",
      "We could not confirm the payment yet. Do not pay again based on this message.",
    ],
  }[kind];

  const Icon =
    kind === "paid"
      ? CheckCircle2
      : ["loading", "pending"].includes(kind)
      ? Clock
      : AlertCircle;

  return (
    <>
      {/* PAYMENT SUCCESS CELEBRATION */}

      <PaymentCelebration
        active={isVerifiedPaid}
        celebrationId={celebrationId}
        amount={data?.totalAmount}
        title="Payment Successful!"
        message="Thank you for choosing ReserveDine. Your payment has been confirmed."
        duration={4500}
      />

      {/* PAYMENT RESULT PAGE */}

      <main className="rd-ps-main">
        <div className="rd-ps-brand">
          RESERVEDINE · SECURE CHECKOUT
        </div>

        <section
          className={`rd-ps-card rd-ps-${kind}`}
        >
          <div className="rd-ps-symbol">
            <Icon
              size={42}
              aria-hidden="true"
            />
          </div>

          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            <h1>{copy[0]}</h1>

            <p className="rd-ps-description">
              {copy[1]}
            </p>

            {waiting && (
              <p className="rd-ps-wait">
                Checking automatically every few
                seconds…
              </p>
            )}
          </div>

          {data && (
            <>
              {/* PAYMENT AMOUNT */}

              <div className="rd-ps-amount">
                <span>
                  {kind === "paid"
                    ? "Amount paid"
                    : "Order total"}
                </span>

                <strong>
                  {money.format(data.totalAmount)}
                </strong>
              </div>

              {/* PAYMENT RECEIPT */}

              <dl className="rd-ps-receipt">
                <div>
                  <dt>Order reference</dt>

                  <dd>
                    {data.orderNumber || orderId}
                  </dd>
                </div>

                <div>
                  <dt>Payment method</dt>

                  <dd>
                    <CreditCard
                      size={16}
                      aria-hidden="true"
                    />
                    Stripe · Card
                  </dd>
                </div>

                <div>
                  <dt>Payment status</dt>

                  <dd>
                    {data.paymentStatus}
                  </dd>
                </div>

                <div>
                  <dt>Order status</dt>

                  <dd>
                    {data.orderStatus?.replaceAll(
                      "_",
                      " "
                    ) || "—"}
                  </dd>
                </div>

                {data.payment?.paymentReference && (
                  <div>
                    <dt>Payment reference</dt>

                    <dd>
                      {
                        data.payment
                          .paymentReference
                      }
                    </dd>
                  </div>
                )}

                {kind === "paid" && (
                  <div>
                    <dt>Paid on</dt>

                    <dd>
                      {new Date(
                        data.paidAt
                      ).toLocaleString("en-IN")}
                    </dd>
                  </div>
                )}
              </dl>
            </>
          )}

          {/* PAGE ACTIONS */}

          <div className="rd-ps-actions">
            {data && (
              <Link
                className="rd-ps-primary"
                to={`/order-confirmation/${encodeURIComponent(
                  orderId
                )}`}
              >
                {kind === "paid"
                  ? "Track your order"
                  : "View order details"}

                <ArrowRight size={18} />
              </Link>
            )}

            {["pending", "error"].includes(kind) && (
              <button
                className="rd-ps-secondary"
                type="button"
                onClick={() =>
                  setAttempt((n) => n + 1)
                }
              >
                <RefreshCw size={17} />
                Check payment status
              </button>
            )}

            <Link
              className="rd-ps-secondary"
              to="/my-orders"
            >
              My Orders
            </Link>

            <Link
              className="rd-ps-menu"
              to="/food-recommendations"
            >
              Continue exploring food
              <ArrowRight size={16} />
            </Link>
          </div>

          {/* SECURITY FOOTER */}

          <footer className="rd-ps-security">
            <ShieldCheck size={17} />
            Server-verified payment status ·
            Stripe test mode
          </footer>
        </section>
      </main>
    </>
  );
}

export default function PaymentSuccess() {
  const [params] = useSearchParams();

  const orderId = params.get("orderId") || "";

  return (
    <div className="rd-ps-page">
      <Navbar />

      <PaymentResult
        key={orderId}
        orderId={orderId}
      />
    </div>
  );
}
