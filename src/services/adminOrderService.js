//adminOrderService.js
import API from "../api/api";

// Get all customer orders with filters and pagination
export const getAdminOrders = async (params = {}) => {
  const response = await API.get("/orders/admin/all", {
    params,
  });

  return response.data;
};

// Get order statistics and payment insights
export const getAdminOrderStats = async () => {
  const response = await API.get("/orders/admin/stats");

  return response.data;
};

// Update order lifecycle status
export const updateAdminOrderStatus = async (
  orderId,
  status
) => {
  const response = await API.patch(
    `/orders/admin/${encodeURIComponent(orderId)}/status`,
    { status }
  );

  return response.data;
};

// Cancel customer order with reason
export const cancelAdminOrder = async (
  orderId,
  reason
) => {
  const response = await API.patch(
    `/orders/admin/${encodeURIComponent(orderId)}/cancel`,
    { reason }
  );

  return response.data;
};

// Record cash payment
export const collectAdminOrderPayment = async (
  orderId
) => {
  const response = await API.patch(
    `/orders/admin/${encodeURIComponent(orderId)}/payment`
  );

  return response.data;
};
