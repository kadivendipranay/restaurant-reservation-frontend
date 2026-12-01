
// Order service for ReserveDine application
import API from "../api/api";

// Calculate order summary using server-side prices
export const previewOrder = async (orderData, config = {}) => {
  const response = await API.post(
    "/orders/preview",
    orderData,
    config
  );

  return response.data;
};

// Place a new food order
export const placeOrder = async (orderData) => {
  const response = await API.post("/orders", orderData);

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
