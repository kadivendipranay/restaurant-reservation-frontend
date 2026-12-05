
 // Order service for ReserveDine application
import API from "../api/api";

// UUID v4 validation pattern
const IDEMPOTENCY_KEY_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// Validate and normalize the checkout key
const validateIdempotencyKey = (key) => {
  if (typeof key !== "string" || !key.trim()) {
    throw new Error("Idempotency key is required");
  }

  const normalizedKey = key.trim().toLowerCase();

  if (!IDEMPOTENCY_KEY_PATTERN.test(normalizedKey)) {
    throw new Error("Invalid idempotency key");
  }

  return normalizedKey;
};

// Calculate order summary using server-side prices
export const previewOrder = async (orderData, config = {}) => {
  const response = await API.post(
    "/orders/preview",
    orderData,
    config
  );

  return response.data;
};

// Place a new food order with duplicate prevention
// Place a new food order with duplicate prevention
export const placeOrder = async (
  orderData,
  idempotencyKey,
  config = {}
) => {
  const validKey = validateIdempotencyKey(idempotencyKey);

  const response = await API.post("/orders", orderData, {
    ...config,
    headers: {
      ...config.headers,
      "Idempotency-Key": validKey,
    },
  });

  return response.data;
};


// Retrieve authenticated customer's orders
export const getMyOrders = async (page = 1, limit = 10) => {
  const response = await API.get("/orders/my-orders", {
    params: {
      page,
      limit,
    },
  });

  return response.data;
};

// Retrieve individual order details
// Supports cancellation and request timeout
export const getOrderById = async (orderId, config = {}) => {
  const response = await API.get(
    `/orders/${encodeURIComponent(orderId)}`,
    config
  );

  return response.data;
};

// Cancel an existing order
export const cancelOrder = async (orderId, reason = "") => {
  const response = await API.patch(
    `/orders/${encodeURIComponent(orderId)}/cancel`,
    { reason }
  );

  return response.data;
};
