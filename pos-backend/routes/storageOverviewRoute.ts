import express from "express";
import { getStorageOverview, patchStorageOverviewItem } from "../controllers/storageOverviewController.js";
import { isVerifiedUser, canManageStore } from "../middlewares/tokenVerification.js";
import { storeContext } from "../middlewares/storeContext.js";

const router = express.Router();

router.get("/", isVerifiedUser, storeContext, canManageStore, getStorageOverview);
router.patch("/item/:id", isVerifiedUser, storeContext, canManageStore, patchStorageOverviewItem);

export default router;
