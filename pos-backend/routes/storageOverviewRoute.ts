import express from "express";
import { getStorageOverview, patchStorageOverviewItem } from "../controllers/storageOverviewController.js";
import { isVerifiedUser, isAdmin } from "../middlewares/tokenVerification.js";
import { storeContext } from "../middlewares/storeContext.js";

const router = express.Router();

router.get("/", isVerifiedUser, storeContext, isAdmin, getStorageOverview);
router.patch("/item/:id", isVerifiedUser, storeContext, isAdmin, patchStorageOverviewItem);

export default router;
