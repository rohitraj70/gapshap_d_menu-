import express from "express";
import { blockCustomer, getCafeSettings, getCustomerBlocks, getCustomerDeviceBlockStatus, unblockCustomer, updateCafeSettings } from "../controllers/settingsController.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

router.get("/", getCafeSettings);
router.get("/device-block-status/:deviceId", getCustomerDeviceBlockStatus);
router.put("/", protect, updateCafeSettings);
router.get("/customer-blocks", protect, getCustomerBlocks);
router.put("/customer-blocks/:deviceId", protect, blockCustomer);
router.delete("/customer-blocks/:deviceId", protect, unblockCustomer);

export default router;
