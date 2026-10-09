import mongoose from "mongoose";

const orderAnalyticsSchema = new mongoose.Schema(
  {
    dateKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    totalOrders: {
      type: Number,
      default: 0,
      min: 0,
    },
    pending: {
      type: Number,
      default: 0,
      min: 0,
    },
    confirmed: {
      type: Number,
      default: 0,
      min: 0,
    },
    completed: {
      type: Number,
      default: 0,
      min: 0,
    },
    declined: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalRevenue: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastUpdated: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

export default mongoose.model("OrderAnalytics", orderAnalyticsSchema);
