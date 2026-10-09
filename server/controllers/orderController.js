import asyncHandler from "express-async-handler";
import Order from "../models/Order.js";
import OrderAnalytics from "../models/OrderAnalytics.js";
import { notifyTelegramNewOrder } from "../utils/telegram.js";
import { ensureOrdersAreOpen } from "./settingsController.js";
import { getDateKey, getNextMidnight, getStartOfCurrentDay } from "../utils/orderRetention.js";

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

export const createOrder = asyncHandler(async (req, res) => {
  if (!(await ensureOrdersAreOpen())) {
    res.status(403);
    throw new Error("The cafe is not accepting orders right now. Please try again later.");
  }

  const { customerName, phone, address, tableNumber, orderType, items, notes } = req.body;

  if (!customerName || !customerName.trim()) {
    res.status(400);
    throw new Error("Customer name is required");
  }

  if (!orderType || !["outside", "in_cafe"].includes(orderType)) {
    res.status(400);
    throw new Error("Order type is required");
  }

  if (orderType === "outside") {
    if (!phone || !phone.trim()) {
      res.status(400);
      throw new Error("Phone number is required for outside delivery");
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
    phone: phone?.trim() || "",
    address: address?.trim() || "",
    tableNumber: tableNumber?.trim() || "",
    orderType,
    items: normalizedItems,
    totalAmount,
    notes: notes?.trim() || "",
  });

  if (global.io) {
    global.io.to("admin-room").emit("new-order", {
      order: {
        ...order.toObject(),
        status: order.status || "pending",
      },
    });
  }

  notifyTelegramNewOrder(order);
  await syncOrderAnalytics(order.createdAt);

  res.status(201).json({ success: true, data: order });
});

export const getOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ createdAt: { $gte: getStartOfCurrentDay() } }).sort({ createdAt: -1 });
  res.json({ success: true, count: orders.length, data: orders });
});

export const getOrderAnalytics = asyncHandler(async (req, res) => {
  const { month } = req.query;
  const now = new Date();
  const selectedMonthValue = month && /^\d{4}-\d{2}$/.test(month)
    ? month
    : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const [year, monthNumber] = selectedMonthValue.split("-").map(Number);
  const monthStart = new Date(year, monthNumber - 1, 1, 0, 0, 0, 0);
  const monthEnd = new Date(year, monthNumber, 1, 0, 0, 0, 0);

  const completedOrders = await Order.find({
    createdAt: { $gte: monthStart, $lt: monthEnd },
    status: "completed",
  }).sort({ createdAt: -1 }).lean();

  const totalRevenue = completedOrders.reduce((sum, order) => sum + (Number(order.totalAmount) || 0), 0);
  const totalOrders = completedOrders.length;
  const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
  const daysInMonth = new Date(year, monthNumber, 0).getDate();

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const startOfWeek = new Date();
  const dayIndex = (startOfWeek.getDay() + 6) % 7;
  startOfWeek.setDate(startOfWeek.getDate() - dayIndex);
  startOfWeek.setHours(0, 0, 0, 0);

  const [todayCompleted, thisWeekCompleted, allCompletedCount] = await Promise.all([
    Order.countDocuments({ createdAt: { $gte: startOfDay }, status: "completed" }),
    Order.countDocuments({ createdAt: { $gte: startOfWeek }, status: "completed" }),
    Order.countDocuments({ status: "completed" }),
  ]);

  const monthlyTrendMap = new Map();
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, monthNumber - 1, day);
    const label = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    monthlyTrendMap.set(String(day), { day, label, orders: 0, revenue: 0 });
  }

  completedOrders.forEach((order) => {
    const orderDate = new Date(order.createdAt);
    const dayKey = String(orderDate.getDate());
    const current = monthlyTrendMap.get(dayKey) || { day: orderDate.getDate(), label: orderDate.toLocaleDateString("en-US", { month: "short", day: "numeric" }), orders: 0, revenue: 0 };
    current.orders += 1;
    current.revenue += Number(order.totalAmount || 0);
    monthlyTrendMap.set(dayKey, current);
  });

  const dayBreakdown = [...monthlyTrendMap.values()].map((entry) => ({
    ...entry,
    revenue: Number(entry.revenue || 0),
    orders: Number(entry.orders || 0),
  }));

  const maxDailyRevenue = dayBreakdown.reduce((max, day) => Math.max(max, day.revenue), 0);
  const bestDay = dayBreakdown.reduce((best, day) => {
    if (!best || day.revenue > best.revenue) return day;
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
      averagePerDay: daysInMonth > 0 ? Number((totalRevenue / daysInMonth).toFixed(2)) : 0,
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

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status, declineReason } = req.body;
  const { id } = req.params;

  if (!status || !["pending", "confirmed", "completed", "declined"].includes(status)) {
    res.status(400);
    throw new Error("Valid order status is required");
  }

  const order = await Order.findById(id);
  if (!order) {
    res.status(404);
    throw new Error("Order not found");
  }

  order.status = status;
  order.declineReason = status === "declined" ? (typeof declineReason === "string" ? declineReason.trim() : "") : "";
  await order.save();
  await syncOrderAnalytics(order.createdAt);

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
