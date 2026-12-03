
// paymentService.js

import API from "../api/api";

// ========================================
// PAYMENT CONSTANTS
// ========================================

const PAYMENT_STATUSES = [
  "PENDING",
  "PAID",
  "FAILED",
  "REFUNDED",
];

const PAYMENT_METHODS = ["CASH", "ONLINE"];

const STRIPE_CHECKOUT_ORIGIN =
  "https://checkout.stripe.com";

// ========================================
// VALIDATION HELPERS
// ========================================

const validateOrderId = (orderId) => {
  if (
    typeof orderId !== "string" ||
    !/^[a-f0-9]{24}$/i.test(orderId)
  ) {
    throw new Error("Invalid order ID.");
  }

  return orderId.toLowerCase();
};

const validateAmount = (amount) => {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Invalid payment amount.");
  }
};

const validateResponse = (response, orderId) => {
  if (
    response?.success !== true ||
    !response.data ||
    response.data.orderId !== orderId
  ) {
    throw new Error("Invalid payment API response.");
  }

  return response.data;
};

// ========================================
// VALIDATE STRIPE CHECKOUT URL
// ========================================

const validateCheckoutUrl = (checkoutUrl) => {
  if (
    typeof checkoutUrl !== "string" ||
    !checkoutUrl.trim()
  ) {
    throw new Error("Stripe Checkout URL is missing.");
  }

  let url;

  try {
    url = new URL(checkoutUrl);
  } catch {
    throw new Error("Invalid Stripe Checkout URL.");
  }

  if (
    url.origin !== STRIPE_CHECKOUT_ORIGIN ||
    url.username ||
    url.password
  ) {
    throw new Error("Untrusted Stripe Checkout URL.");
  }

  return url.href;
};

// ========================================
// CREATE STRIPE CHECKOUT SESSION
// ========================================

export const createCheckoutSession = async (
  orderId,
  config = {}
) => {
  const validOrderId = validateOrderId(orderId);

  const { data } = await API.post(
    "/payments/checkout",
    {
      orderId: validOrderId,
    },
    config
  );

  const checkout = validateResponse(
    data,
    validOrderId
  );

  // Validate payment reference.

  if (
    typeof checkout.paymentId !== "string" ||
    !/^[a-f0-9]{24}$/i.test(checkout.paymentId)
  ) {
    throw new Error("Invalid payment reference.");
  }

  // Accept Stripe test sessions only.

  if (
    typeof checkout.sessionId !== "string" ||
    !checkout.sessionId.startsWith("cs_test_")
  ) {
    throw new Error("Invalid Stripe test session.");
  }

  validateAmount(checkout.amount);

  if (checkout.currency !== "INR") {
    throw new Error("Unsupported payment currency.");
  }

  // Validate session expiration.

  const expiresAt = Date.parse(checkout.expiresAt);

  if (
    !Number.isFinite(expiresAt) ||
    expiresAt <= Date.now()
  ) {
    throw new Error(
      "Payment session has expired. Please try again."
    );
  }

  const checkoutUrl = validateCheckoutUrl(
    checkout.checkoutUrl
  );

  return {
    ...data,
    data: {
      ...checkout,
      checkoutUrl,
    },
  };
};

// ========================================
// GET CUSTOMER PAYMENT STATUS
// ========================================

export const getPaymentStatus = async (
  orderId,
  config = {}
) => {
  const validOrderId = validateOrderId(orderId);

  const { data } = await API.get(
    `/payments/status/${encodeURIComponent(validOrderId)}`,
    config
  );

  const payment = validateResponse(
    data,
    validOrderId
  );

  if (
    !PAYMENT_METHODS.includes(payment.paymentMethod)
  ) {
    throw new Error("Invalid payment method.");
  }

  if (
    !PAYMENT_STATUSES.includes(payment.paymentStatus)
  ) {
    throw new Error("Invalid payment status.");
  }

  validateAmount(payment.totalAmount);

  if (payment.currency !== "INR") {
    throw new Error("Invalid payment currency.");
  }

  // Validate successful online payments.

  if (
    payment.paymentMethod === "ONLINE" &&
    payment.paymentStatus === "PAID"
  ) {
    const paidAt = Date.parse(payment.paidAt);

    if (
      payment.payment?.status !== "SUCCESS" ||
      payment.payment?.currency !== "INR" ||
      payment.payment?.amount !==
        Math.round(payment.totalAmount * 100) ||
      !Number.isFinite(paidAt)
    ) {
      throw new Error(
        "Payment verification is incomplete."
      );
    }
  }

  return data;
};
