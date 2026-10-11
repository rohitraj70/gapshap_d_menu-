import express from "express";
import { createOrder, getDashboardOrderStats, getOrderAnalytics, getOrderById, getOrderPushNotificationConfig, getOrders, removeOrderPushSubscription, saveOrderPushSubscription, updateOrderStatus } from "../controllers/orderController.js";
import { protect } from "../middleware/auth.js";
import { pushSubscriptionRateLimit } from "../middleware/pushSubscriptionRateLimit.js";

const router = express.Router();

router.post("/", createOrder);
router.get("/push-notifications/config", getOrderPushNotificationConfig);
router.get("/", protect, getOrders);
router.get("/analytics", protect, getOrderAnalytics);
router.get("/analytics-summary", protect, getDashboardOrderStats);
router.post("/:id/push-subscription", pushSubscriptionRateLimit, saveOrderPushSubscription);
router.delete("/:id/push-subscription", pushSubscriptionRateLimit, removeOrderPushSubscription);
router.get("/:id", getOrderById);
router.put("/:id/status", protect, updateOrderStatus);

export default router;
