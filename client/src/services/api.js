import axios from "axios";

export const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const api = axios.create({
  baseURL: API_BASE_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("gapshap_admin_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401 && window.location.pathname.startsWith("/admin")) {
      localStorage.removeItem("gapshap_admin_token");
      localStorage.removeItem("gapshap_admin_user");
      if (window.location.pathname !== "/admin/login") {
        window.location.href = "/admin/login";
      }
    }
    return Promise.reject(error);
  }
);

// Public
export const fetchCategories = () => api.get("/categories");
export const fetchMenu = (params) => api.get("/menu", { params });
export const fetchMenuItem = (id) => api.get(`/menu/${id}`);
export const fetchMenuByCategory = (categoryId) => api.get(`/menu/category/${categoryId}`);

// Orders
export const createOrder = (payload) => api.post("/orders", payload);
export const getOrders = () => api.get("/orders");
export const getOrderAnalytics = (month) => api.get("/orders/analytics", { params: month ? { month } : {} });
export const getDashboardOrderStats = () => api.get("/orders/analytics-summary");
export const getOrderById = (id) => api.get(`/orders/${id}`);
export const getOrderPushNotificationConfig = () => api.get("/orders/push-notifications/config");
export const saveOrderPushSubscription = (id, subscription) =>
  api.post(`/orders/${id}/push-subscription`, { subscription });
export const removeOrderPushSubscription = (id, endpoint) =>
  api.delete(`/orders/${id}/push-subscription`, { data: { endpoint } });
export const updateOrderStatus = (id, status, declineReason = "") => api.put(`/orders/${id}/status`, { status, declineReason });

export const submitFeedback = (payload) => api.post("/feedback", payload);
export const getFeedback = () => api.get("/feedback");

// Cafe settings
export const fetchCafeSettings = () => api.get("/settings");
export const updateCafeSettings = (payload) => api.put("/settings", payload);
export const getCustomerBlocks = () => api.get("/settings/customer-blocks");
export const getCustomerDeviceBlockStatus = (deviceId) => api.get(`/settings/device-block-status/${deviceId}`);
export const blockCustomer = (deviceId, reason) => api.put(`/settings/customer-blocks/${deviceId}`, { reason });
export const unblockCustomer = (deviceId) => api.delete(`/settings/customer-blocks/${deviceId}`);

// Auth
export const loginAdmin = (payload) => api.post("/auth/login", payload);
export const getMe = () => api.get("/auth/me");

// Admin categories
export const createCategory = (payload) => api.post("/categories", payload);
export const updateCategory = (id, payload) => api.put(`/categories/${id}`, payload);
export const deleteCategory = (id) => api.delete(`/categories/${id}`);

// Admin menu items (multipart when image included)
export const createMenuItem = (formData) =>
  api.post("/menu", formData);
export const updateMenuItem = (id, formData) =>
  api.put(`/menu/${id}`, formData);
export const deleteMenuItem = (id) => api.delete(`/menu/${id}`);

export default api;
