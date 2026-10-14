import mongoose from "mongoose";

const customerDeviceSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, unique: true },
    reason: { type: String, default: "", trim: true, maxlength: 500 },
    blockedUntil: { type: Date, default: null },
    lastSeenAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

customerDeviceSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("CustomerDevice", customerDeviceSchema);