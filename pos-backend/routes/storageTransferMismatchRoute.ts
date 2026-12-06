import express from "express";
import { getTransferMismatches } from "../controllers/storageOverviewController.js";
import { isVerifiedUser, isAdmin } from "../middlewares/tokenVerification.js";
import { storeContext } from "../middlewares/storeContext.js";

const router = express.Router();

router.get("/", isVerifiedUser, storeContext, isAdmin, getTransferMismatches);

export default router;
