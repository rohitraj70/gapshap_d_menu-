import asyncHandler from "express-async-handler";
import CafeSettings from "../models/CafeSettings.js";
import CustomerDevice from "../models/CustomerDevice.js";

const DEVICE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DEVICE_BLOCK_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

const getOrCreateSettings = () => CafeSettings.findOneAndUpdate(
  {},
  { $setOnInsert: { acceptingOrders: true, customerCareNumber: "" } },
  { new: true, upsert: true, setDefaultsOnInsert: true }
);

export const getCafeSettings = asyncHandler(async (req, res) => {
  const settings = await getOrCreateSettings();
  res.json({
    success: true,
    data: {
      acceptingOrders: settings.acceptingOrders,
      customerCareNumber: settings.customerCareNumber,
    },
  });
});

export const updateCafeSettings = asyncHandler(async (req, res) => {
  const settings = await getOrCreateSettings();

  if (typeof req.body.acceptingOrders === "boolean") {
    settings.acceptingOrders = req.body.acceptingOrders;
  }

  if (req.body.customerCareNumber !== undefined) {
    settings.customerCareNumber = String(req.body.customerCareNumber).trim().slice(0, 30);
  }

  await settings.save();
  res.json({
    success: true,
    data: {
      acceptingOrders: settings.acceptingOrders,
      customerCareNumber: settings.customerCareNumber,
    },
  });
});

export const getCustomerBlocks = asyncHandler(async (_req, res) => {
  const now = new Date();
  const blocks = await CustomerDevice.find({ blockedUntil: { $gt: now }, expiresAt: { $gt: now } }).sort({ blockedUntil: 1 }).lean();
  res.json({ success: true, data: blocks });
});

export const getCustomerDeviceBlockStatus = asyncHandler(async (req, res) => {
  const deviceId = String(req.params.deviceId || "").trim();
  if (!DEVICE_ID_PATTERN.test(deviceId)) {
    res.status(400);
    throw new Error("A valid device ID is required");
  }

  const block = await getOutsideOrderBlock(deviceId);
  res.json({ success: true, data: { blocked: Boolean(block) } });
});

export const blockCustomer = asyncHandler(async (req, res) => {
  const deviceId = String(req.params.deviceId || "").trim();
  const reason = typeof req.body.reason === "string" ? req.body.reason.trim() : "";
  if (!DEVICE_ID_PATTERN.test(deviceId) || !reason || reason.length > 500) {
    res.status(400);
    throw new Error("A valid device ID and a block reason of at most 500 characters are required");
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + DEVICE_BLOCK_DURATION_MS);
  const block = await CustomerDevice.findOneAndUpdate(
    { deviceId },
    { $set: { reason, blockedUntil: expiresAt, lastSeenAt: now, expiresAt } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.json({ success: true, data: block });
});

export const unblockCustomer = asyncHandler(async (req, res) => {
  const deviceId = String(req.params.deviceId || "").trim();
  await CustomerDevice.updateOne({ deviceId }, { $set: { reason: "", blockedUntil: null } });
  res.json({ success: true });
});

export const getOutsideOrderBlock = async (deviceId) => {
  const now = new Date();
  return CustomerDevice.findOne({ deviceId, blockedUntil: { $gt: now }, expiresAt: { $gt: now } });
};

export const registerCustomerDevice = async (deviceId) => {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + DEVICE_BLOCK_DURATION_MS);
  const device = await CustomerDevice.findOne({ deviceId });
  if (!device) {
    await CustomerDevice.create({ deviceId, lastSeenAt: now, expiresAt });
    return;
  }

  device.lastSeenAt = now;
  if (!device.blockedUntil || device.blockedUntil <= now) {
    device.expiresAt = expiresAt;
    device.blockedUntil = null;
    device.reason = "";
  }
  await device.save();
};

export const ensureOrdersAreOpen = async () => {
  const settings = await getOrCreateSettings();
  return settings.acceptingOrders;
};
