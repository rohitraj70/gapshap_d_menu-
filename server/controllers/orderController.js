import asyncHandler from "express-async-handler";
import Order from "../models/Order.js";
import OrderAnalytics from "../models/OrderAnalytics.js";
import { notifyTelegramNewOrder } from "../utils/telegram.js";
import { sendOrderStatusPushNotifications } from "../utils/webPush.js";
import { ensureOrdersAreOpen, getOutsideOrderBlock, registerCustomerDevice } from "./settingsController.js";
import { getDateKey, getNextMidnight, getStartOfCurrentDay } from "../utils/orderRetention.js";

const EMOJI_PATTERN = /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u{20E3}]/u;
const DEVICE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const buildOrderAnalyticsSummary = (orders = []) => {
  const completedOrders = orders.filter((order) => order.status === "completed");
  const totalRevenue = completedOrders.reduce((sum, order) => sum + Number(order.totalAmount || 0), 0);

  return {
    totalOrders: completedOrders.length,
    pending: 0,
    confirmed: 0,
    completed: completedOrders.length,
    declined: 0,
    totalRevenue,
  };
};

const syncOrderAnalytics = async (date = new Date()) => {
  const dateKey = getDateKey(date);
  const startOfDay = getStartOfCurrentDay(date);
  const endOfDay = getNextMidnight(date);

  const orders = await Order.find({
    createdAt: { $gte: startOfDay, $lt: endOfDay },
  }).lean();

  const summary = buildOrderAnalyticsSummary(orders);

  await OrderAnalytics.findOneAndUpdate(
    { dateKey },
    {
      ...summary,
      dateKey,
      lastUpdated: new Date(),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return summary;
};

const shiftDateKey = (dateKey, dayOffset) => {
  const [year, month, day] = dateKey.split("-").map(Number);
  const shiftedDate = new Date(Date.UTC(year, month - 1, day + dayOffset));
  return `${shiftedDate.getUTCFullYear()}-${String(shiftedDate.getUTCMonth() + 1).padStart(2, "0")}-${String(shiftedDate.getUTCDate()).padStart(2, "0")}`;
};

export const createOrder = asyncHandler(async (req, res) => {
  if (!(await ensureOrdersAreOpen())) {
    res.status(403);
    throw new Error("The cafe is not accepting orders right now. Please try again later.");
  }

  const { customerName, phone, address, tableNumber, orderType, items, notes } = req.body;
  const deviceId = typeof req.body.deviceId === "string" ? req.body.deviceId.trim() : "";
  const normalizedPhone = phone?.trim() || "";
  const normalizedNotes = notes?.trim() || "";

  if ([customerName, phone, address, tableNumber, notes].some((value) => typeof value === "string" && EMOJI_PATTERN.test(value))) {
    res.status(400);
    throw new Error("Emojis are not allowed in order details");
  }

  if (!customerName || !customerName.trim()) {
    res.status(400);
    throw new Error("Customer name is required");
  }

  if (!orderType || !["outside", "in_cafe"].includes(orderType)) {
    res.status(400);
    throw new Error("Order type is required");
  }

  if (!DEVICE_ID_PATTERN.test(deviceId)) {
    res.status(400);
    throw new Error("This device could not be identified. Refresh the page and try again.");
  }
  await registerCustomerDevice(deviceId);

  if (normalizedPhone && !/^\d{1,10}$/.test(normalizedPhone)) {
    res.status(400);
    throw new Error("Phone number must contain no more than 10 digits");
  }

  if (orderType === "outside") {
    if (!/^\d{10}$/.test(normalizedPhone)) {
      res.status(400);
      throw new Error("A valid 10-digit phone number is required for outside delivery");
    }
    if (!address || !address.trim()) {
      res.status(400);
      throw new Error("Address is required for outside delivery");
    }
  }

  if (orderType === "in_cafe") {
    if (!tableNumber || !tableNumber.trim()) {
      res.status(400);
      throw new Error("Table number is required for in-cafe orders");
    }
  }

  const customerBlock = await getOutsideOrderBlock(deviceId);

  const noteWordCount = normalizedNotes ? normalizedNotes.split(/\s+/).length : 0;
  if (noteWordCount > 0 && noteWordCount < 3) {
    res.status(400);
    throw new Error("Order notes must contain at least 3 words");
  }

  if (!Array.isArray(items) || items.length === 0) {
    res.status(400);
    throw new Error("At least one item is required");
  }

  const normalizedItems = items.map((item) => {
    if (!item || !item.menuItemId || !item.name || !Number(item.qty) || Number(item.qty) <= 0 || !Number(item.price) || Number(item.price) < 0) {
      throw new Error("Each order item must include valid menuItemId, name, qty, and price");
    }

    return {
      menuItemId: item.menuItemId,
      name: item.name,
      variantLabel: item.variantLabel || "",
      qty: Number(item.qty),
      price: Number(item.price),
    };
  });

  const totalAmount = normalizedItems.reduce((sum, item) => sum + item.qty * item.price, 0);

  const order = await Order.create({
    customerName: customerName.trim(),
    deviceId,
    isBlockedAttempt: Boolean(customerBlock),
    phone: normalizedPhone,
    address: address?.trim() || "",
    tableNumber: tableNumber?.trim() || "",
    orderType,
    items: normalizedItems,
    totalAmount,
    notes: normalizedNotes,
  });

  if (global.io) {
    global.io.to("admin-room").emit("new-order", {
      order: {
        ...order.toObject(),
        status: order.status || "pending",
        blockedDevice: Boolean(customerBlock),
      },
    });
  }

  if (!customerBlock) notifyTelegramNewOrder(order);
  try {
    await syncOrderAnalytics(order.createdAt);
  } catch (error) {
    console.error("Order analytics sync failed:", error.message);
  }

  res.status(201).json({ success: true, data: order });
});

export const getOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ createdAt: { $gte: getStartOfCurrentDay() } })
    .select("+isBlockedAttempt")
    .sort({ createdAt: -1 });
  const data = orders.map((order) => ({ ...order.toObject(), blockedDevice: Boolean(order.isBlockedAttempt) }));
  res.json({ success: true, count: data.length, data });
});

export const getOrderAnalytics = asyncHandler(async (req, res) => {
  const { month } = req.query;
  const now = new Date();
  const isValidMonth = month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
  const selectedMonthValue = isValidMonth
    ? month
    : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const [year, monthNumber] = selectedMonthValue.split("-").map(Number);
  const monthStartKey = `${selectedMonthValue}-01`;
  const nextMonthDate = new Date(Date.UTC(year, monthNumber, 1));
  const monthEndKey = `${nextMonthDate.getUTCFullYear()}-${String(nextMonthDate.getUTCMonth() + 1).padStart(2, "0")}-01`;
  const todayKey = getDateKey(now);
  const [monthSummaries, weekSummaries, lifetimeSummary] = await Promise.all([
    OrderAnalytics.find({ dateKey: { $gte: monthStartKey, $lt: monthEndKey } }).sort({ dateKey: 1 }).lean(),
    (() => {
      const [todayYear, todayMonth, todayDay] = todayKey.split("-").map(Number);
      const weekday = new Date(Date.UTC(todayYear, todayMonth - 1, todayDay)).getUTCDay();
      const weekStartKey = shiftDateKey(todayKey, -((weekday + 6) % 7));
      return OrderAnalytics.find({ dateKey: { $gte: weekStartKey, $lte: todayKey } }).lean();
    })(),
    OrderAnalytics.aggregate([
      { $group: { _id: null, totalCompleted: { $sum: "$completed" } } },
    ]),
  ]);

  const summariesByDate = new Map(monthSummaries.map((summary) => [summary.dateKey, summary]));
  const totalOrders = monthSummaries.reduce((sum, summary) => sum + Number(summary.completed ?? summary.totalOrders ?? 0), 0);
  const totalRevenue = monthSummaries.reduce((sum, summary) => sum + Number(summary.totalRevenue || 0), 0);
  const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const todaySummary = weekSummaries.find((summary) => summary.dateKey === todayKey);
  const todayCompleted = Number(todaySummary?.completed ?? todaySummary?.totalOrders ?? 0);
  const thisWeekCompleted = weekSummaries.reduce((sum, summary) => sum + Number(summary.completed ?? summary.totalOrders ?? 0), 0);
  const allCompletedCount = Number(lifetimeSummary[0]?.totalCompleted || 0);
  const dayBreakdown = [];

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateKey = `${selectedMonthValue}-${String(day).padStart(2, "0")}`;
    const date = new Date(Date.UTC(year, monthNumber - 1, day));
    const summary = summariesByDate.get(dateKey);
    dayBreakdown.push({
      day,
      label: date.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" }),
      orders: Number(summary?.completed ?? summary?.totalOrders ?? 0),
      revenue: Number(summary?.totalRevenue || 0),
    });
  }

  const maxDailyRevenue = dayBreakdown.reduce((max, day) => Math.max(max, day.revenue), 0);
  const bestDay = dayBreakdown.reduce((best, day) => {
    if (day.revenue > (best?.revenue || 0)) return day;
    return best;
  }, null) || { label: "No sales", orders: 0, revenue: 0 };

  res.json({
    success: true,
    data: {
      selectedMonth: selectedMonthValue,
      today: todayCompleted,
      thisWeek: thisWeekCompleted,
      thisMonth: totalOrders,
      total: allCompletedCount,
      totalOrders,
      totalRevenue,
      averageOrderValue,
      averagePerDay: daysInMonth > 0 ? Number((totalOrders / daysInMonth).toFixed(2)) : 0,
      daysInMonth,
      completionRate: allCompletedCount > 0 ? Number(((allCompletedCount / Math.max(allCompletedCount, 1)) * 100).toFixed(1)) : 0,
      bestDay,
      dayBreakdown,
      maxDailyRevenue,
      revenueGrowth: 0,
      notes: `${totalOrders} completed sales in ${selectedMonthValue}`,
    },
  });
});

export const getDashboardOrderStats = asyncHandler(async (req, res) => {
  const dateKey = getDateKey();
  const analytics = await OrderAnalytics.findOne({ dateKey }).lean();

  if (!analytics) {
    const emptySummary = {
      dateKey,
      totalOrders: 0,
      pending: 0,
      confirmed: 0,
      completed: 0,
      declined: 0,
      totalRevenue: 0,
      lastUpdated: new Date(),
    };

    res.json({ success: true, data: emptySummary });
    return;
  }

  res.json({ success: true, data: analytics });
});

export const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);

  if (!order) {
    res.status(404);
    throw new Error("Order not found");
  }

  res.json({ success: true, data: order });
});

export const getOrderPushNotificationConfig = asyncHandler(async (_req, res) => {
  const configured = Boolean(
    process.env.VAPID_PUBLIC_KEY &&
    process.env.VAPID_PRIVATE_KEY &&
    process.env.VAPID_SUBJECT
  );

  res.json({
    success: true,
    data: {
      enabled: configured,
      publicKey: configured ? process.env.VAPID_PUBLIC_KEY : "",
    },
  });
});

export const saveOrderPushSubscription = asyncHandler(async (req, res) => {
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY || !process.env.VAPID_SUBJECT) {
    res.status(503);
    throw new Error("Order notifications are not configured");
  }

  const subscription = req.body?.subscription;
  const endpoint = subscription?.endpoint;
  const p256dh = subscription?.keys?.p256dh;
  const auth = subscription?.keys?.auth;

  let endpointUrl;
  try {
    endpointUrl = new URL(endpoint);
  } catch {
    res.status(400);
    throw new Error("A valid push subscription is required");
  }

  if (
    endpointUrl.protocol !== "https:"
    || endpoint.length > 2048
    || typeof p256dh !== "string"
    || p256dh.length > 256
    || typeof auth !== "string"
    || auth.length > 256
  ) {
    res.status(400);
    throw new Error("A valid push subscription is required");
  }

  const order = await Order.findById(req.params.id).select("+pushSubscriptions");
  if (!order) {
    res.status(404);
    throw new Error("Order not found");
  }
  if (["completed", "declined"].includes(order.status)) {
    res.status(409);
    throw new Error("Notifications are no longer available for this order");
  }

  order.pushSubscriptions = order.pushSubscriptions.filter(
    (savedSubscription) => savedSubscription.endpoint !== endpoint
  );
  if (order.pushSubscriptions.length >= 5) {
    res.status(409);
    throw new Error("This order already has the maximum number of notification devices");
  }

  order.pushSubscriptions.push({ endpoint, keys: { p256dh, auth } });
  await order.save();

  res.status(201).json({ success: true });
});

export const removeOrderPushSubscription = asyncHandler(async (req, res) => {
  const { endpoint } = req.body || {};
  if (typeof endpoint !== "string" || endpoint.length > 2048) {
    res.status(400);
    throw new Error("A valid push subscription endpoint is required");
  }

  const order = await Order.findById(req.params.id).select("+pushSubscriptions");
  if (!order) {
    res.status(404);
    throw new Error("Order not found");
  }

  order.pushSubscriptions = order.pushSubscriptions.filter(
    (savedSubscription) => savedSubscription.endpoint !== endpoint
  );
  await order.save();

  res.json({ success: true });
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status, declineReason } = req.body;
  const { id } = req.params;

  if (!status || !["pending", "confirmed", "completed", "declined"].includes(status)) {
    res.status(400);
    throw new Error("Valid order status is required");
  }

  const order = await Order.findById(id).select("+pushSubscriptions");
  if (!order) {
    res.status(404);
    throw new Error("Order not found");
  }

  const statusChanged = order.status !== status;
  order.status = status;
  order.declineReason = status === "declined" ? (typeof declineReason === "string" ? declineReason.trim() : "") : "";
  await order.save();
  await syncOrderAnalytics(order.createdAt);

  if (statusChanged) {
    sendOrderStatusPushNotifications(order).catch((error) => {
      console.error("Unable to send order push notifications:", error.message);
    });
  }

  if (global.io) {
    global.io.to(`order:${id}`).emit("order:status-updated", {
      order: {
        ...order.toObject(),
        status: order.status,
        declineReason: order.declineReason,
      },
    });
  }

  res.json({ success: true, data: order });
});
