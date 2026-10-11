import webPush from "web-push";
import Order from "../models/Order.js";

export const sendOrderStatusPushNotifications = async (order) => {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CLIENT_URL } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) return;

  webPush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

  const orderId = String(order._id);
  const orderUrl = new URL("/order-status", CLIENT_URL || "http://localhost:5173");
  orderUrl.searchParams.set("id", orderId);
  const messages = {
    confirmed: "Your order has been confirmed.",
    completed: "Your order is ready. Thank you for visiting Gapshap Cafe!",
    declined: "The cafe could not accept your order. Open the app for details.",
    pending: "Your order is waiting for confirmation.",
  };
  const payload = JSON.stringify({
    title: "Gapshap Cafe order update",
    body: messages[order.status],
    url: orderUrl.toString(),
    orderId,
  });
  const subscriptions = [...(order.pushSubscriptions || [])];
  if (subscriptions.length === 0) return;

  const results = await Promise.allSettled(
    subscriptions.map((subscription) =>
      webPush.sendNotification(subscription.toObject?.() || subscription, payload)
    )
  );
  const expiredEndpoints = results.flatMap((result, index) =>
    result.status === "rejected" && [404, 410].includes(result.reason.statusCode)
      ? [subscriptions[index].endpoint]
      : []
  );

  if (expiredEndpoints.length > 0) {
    await Order.updateOne(
      { _id: order._id },
      { $pull: { pushSubscriptions: { endpoint: { $in: expiredEndpoints } } } }
    );
  }

  results.forEach((result) => {
    if (result.status === "rejected" && ![404, 410].includes(result.reason.statusCode)) {
      console.error("Order push notification failed:", result.reason.message);
    }
  });
};