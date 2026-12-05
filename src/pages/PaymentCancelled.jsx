import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, Clock, CheckCircle2, ArrowRight, RefreshCw, ShieldCheck } from "lucide-react";
import Navbar from "../components/Navbar";
import { getPaymentStatus, createCheckoutSession } from "../services/paymentService";
import "../styles/PaymentSuccess.css";
import "../styles/PaymentCancelled.css";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const validId = id => /^[a-f0-9]{24}$/i.test(id);

function Recovery({ orderId }) {
  const [revision, setRevision] = useState(0);
  const [view, setView] = useState({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const action = useRef(null);
  useEffect(() => () => action.current?.abort(), []);
  useEffect(() => {
    if (!validId(orderId)) return;
    const controller = new AbortController();
    let active = true;
    setView({ kind: "loading" });
    getPaymentStatus(orderId, { signal: controller.signal, timeout: 12000 })
      .then(({ data }) => {
        if (!active) return;
        setView(data.paymentMethod === "ONLINE" ? { kind: data.paymentStatus, data } : { kind: "invalid" });
      })
      .catch(err => {
        if (active) setView({ kind: [400,401,403,404].includes(err.response?.status) ? "unavailable" : "error" });
      });
    return () => { active = false; controller.abort(); };
  }, [orderId, revision]);
  const { kind, data } = validId(orderId) ? view : { kind: "invalid" };
  const eligible = data?.orderStatus === "PLACED" && ["PENDING", "FAILED"].includes(kind);
  async function resume() {
    if (!eligible || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    const controller = new AbortController();
    action.current = controller;
    try {
      const { data: latest } = await getPaymentStatus(orderId, { signal: controller.signal, timeout: 12000 });
      if (controller.signal.aborted) return;
      setView(latest.paymentMethod === "ONLINE" ? { kind: latest.paymentStatus, data: latest } : { kind: "invalid" });
      if (latest.paymentMethod !== "ONLINE" || latest.orderStatus !== "PLACED" || !["PENDING", "FAILED"].includes(latest.paymentStatus)) return;
      const { data: checkout } = await createCheckoutSession(orderId, { signal: controller.signal });
      if (controller.signal.aborted) return;
      const url = new URL(checkout.checkoutUrl);
      if (url.origin !== "https://checkout.stripe.com" || url.username || url.password) throw new Error("Invalid checkout URL");
      window.location.assign(url.href);
    } catch (err) {
      if (!controller.signal.aborted) {
        setError("Payment could not be opened. Check the latest status before trying again. Your order is saved.");
        setRevision(n => n + 1);
      }
    } finally {
      lock.current = false;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  const copy = {
    loading: ["Checking your payment", "Please wait while we verify your order."],
    PENDING: ["Payment not completed yet", "Your order is saved. You can resume an available checkout session. If you already paid, check the status first."],
    FAILED: ["Payment not completed", "Your order is saved. You may retry payment if the previous attempt is eligible."],
    PAID: ["Payment already successful", "Your payment has been verified. You do not need to pay again."],
    REFUNDED: ["Payment refunded", "Your payment is recorded as refunded."],
    invalid: ["Invalid payment link", "This link does not identify a valid online payment."],
    unavailable: ["Payment unavailable", "We could not access this order. Check your account and My Orders."],
    error: ["Unable to verify payment", "Check your payment status again before attempting payment."]
  }[kind] || ["Unable to verify payment", "Please check My Orders."];
  const Icon = kind === "PAID" ? CheckCircle2 : ["PENDING", "loading"].includes(kind) ? Clock : AlertCircle;
  return <main className="rd-ps-main rd-pc-main">
    <div className="rd-ps-brand">RESERVEDINE · SECURE CHECKOUT</div>
    <section className={`rd-ps-card rd-ps-${kind === "PAID" ? "paid" : kind === "FAILED" ? "failed" : kind}`}>
      <div className="rd-ps-symbol"><Icon size={42} aria-hidden="true" /></div>
      <div role="status" aria-live="polite"><h1>{copy[0]}</h1><p className="rd-ps-description">{copy[1]}</p></div>
      {data && <>
        <div className="rd-ps-amount"><span>{kind === "PAID" ? "Amount paid" : "Order total"}</span><strong>{money.format(data.totalAmount)}</strong></div>
        <dl className="rd-ps-receipt">
          <div><dt>Order reference</dt><dd>{data.orderNumber || orderId}</dd></div>
          <div><dt>Payment status</dt><dd>{data.paymentStatus}</dd></div>
          <div><dt>Order status</dt><dd>{data.orderStatus?.replaceAll("_", " ")}</dd></div>
          {data.payment?.paymentReference && <div><dt>Payment reference</dt><dd>{data.payment.paymentReference}</dd></div>}
        </dl>
      </>}
      {eligible && <p className="rd-pc-note">Continue with your existing order. No new order will be created.</p>}
      {error && <p className="rd-pc-error" role="alert">{error}</p>}
      <div className="rd-ps-actions">
        {eligible && <button type="button" className="rd-ps-primary" disabled={busy} onClick={resume}>{busy ? "Checking payment…" : kind === "PENDING" ? "Resume Payment" : "Retry Payment"}<ArrowRight size={18} /></button>}
        {kind === "PAID" && <Link className="rd-ps-primary" to={`/payment-success?orderId=${encodeURIComponent(orderId)}`}>View successful payment <ArrowRight size={18} /></Link>}
        {["PENDING", "FAILED", "error"].includes(kind) && <button type="button" className="rd-ps-secondary" disabled={busy} onClick={() => { setError(""); setRevision(n => n + 1); }}><RefreshCw size={17} /> Check payment status</button>}
        {data && <Link className="rd-ps-secondary" to={`/order-confirmation/${encodeURIComponent(orderId)}`}>View order details</Link>}
        <Link className="rd-ps-secondary" to="/my-orders">My Orders</Link>
        <Link className="rd-ps-menu" to="/food-recommendations">Continue exploring food <ArrowRight size={16} /></Link>
      </div>
      <footer className="rd-ps-security"><ShieldCheck size={17} /> Server-verified payment status · Stripe test mode</footer>
    </section>
  </main>;
}
export default function PaymentCancelled() {
  const [params] = useSearchParams();
  const orderId = params.get("orderId") || "";
  return <div className="rd-ps-page"><Navbar /><Recovery key={orderId} orderId={orderId} /></div>;
}
