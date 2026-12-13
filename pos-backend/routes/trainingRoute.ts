import express from "express";
import {
    getContext,
    getChecklists,
    updateChecklist,
    getMyTraining,
    toggleMySelfItem,
    getTeam,
    getTrainees,
    getMember,
    updateAssignment,
    toggleMemberItemCheck
} from "../controllers/trainingController.js";
import { isVerifiedUser } from "../middlewares/tokenVerification.js";
import { storeContext } from "../middlewares/storeContext.js";

const router = express.Router();

// Role checks (admin / manager / buddy / self) happen in the controller.
router.use(isVerifiedUser, storeContext);

router.get("/context", getContext);
router.get("/checklists", getChecklists);
router.put("/checklists/:type", updateChecklist);
router.get("/me", getMyTraining);
router.patch("/me/self/:itemId", toggleMySelfItem);
router.get("/team", getTeam);
router.get("/trainees", getTrainees);
router.get("/members/:userId", getMember);
router.patch("/members/:userId/assignment", updateAssignment);
router.patch("/members/:userId/items/:itemId", toggleMemberItemCheck);

export default router;
