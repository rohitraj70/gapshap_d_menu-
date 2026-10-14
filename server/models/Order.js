import mongoose from "mongoose";
import { getNextMidnight } from "../utils/orderRetention.js";

const orderItemSchema = new mongoose.Schema(
  {
    menuItemId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: "MenuItem" },
    name: { type: String, required: true, trim: true },
    variantLabel: { type: String, default: "" },
    qty: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

const pushSubscriptionSchema = new mongoose.Schema(
  {
    endpoint: { type: String, required: true, maxlength: 2048 },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true, trim: true },
    deviceId: { type: String, required: true },
    isBlockedAttempt: { type: Boolean, default: false, select: false },
    phone: { type: String, default: "" },
    address: { type: String, default: "" },
    tableNumber: { type: String, default: "" },
    orderType: {
      type: String,
      enum: ["outside", "in_cafe"],
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "confirmed", "completed", "declined"],
      default: "pending",
    },
    items: { type: [orderItemSchema], required: true },
    totalAmount: { type: Number, required: true, min: 0 },
    notes: { type: String, default: "" },
    declineReason: { type: String, default: "" },
    pushSubscriptions: { type: [pushSubscriptionSchema], default: [], select: false },
    expiresAt: { type: Date, default: getNextMidnight },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_document, result) => {
        delete result.pushSubscriptions;
        delete result.isBlockedAttempt;
        return result;
      },
    },
    toObject: {
      transform: (_document, result) => {
        delete result.pushSubscriptions;
        delete result.isBlockedAttempt;
        return result;
      },
    },
  }
);

orderSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("Order", orderSchema);
