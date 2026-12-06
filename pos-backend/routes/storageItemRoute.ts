import express from "express";
import { addStorageItem, getStorageItems, getStorageItemById, updateStorageItem, deleteStorageItem, getLowStockItems, getStorageItemStores } from "../controllers/storageItemController.js";

import { isVerifiedUser, canManageStore } from "../middlewares/tokenVerification.js";
import { storeContext } from "../middlewares/storeContext.js";
const router = express.Router();

// Get low stock items (must come before /:id)
router.get("/low-stock", isVerifiedUser, storeContext, getLowStockItems);

// Get all storage items
router.get("/", isVerifiedUser, storeContext, getStorageItems);

// Copies of one item code across the caller's stores. Must stay before /:id.
router.get("/by-code/:code/stores", isVerifiedUser, storeContext, canManageStore, getStorageItemStores);

// Get storage item by ID
router.get("/:id", isVerifiedUser, storeContext, getStorageItemById);

// Create storage item (Admin only)
router.post("/", isVerifiedUser, storeContext, canManageStore, addStorageItem);

// Update storage item (Admin only)
router.put("/:id", isVerifiedUser, storeContext, canManageStore, updateStorageItem);

// Delete storage item (Admin only)
router.delete("/:id", isVerifiedUser, storeContext, canManageStore, deleteStorageItem);

export default router;