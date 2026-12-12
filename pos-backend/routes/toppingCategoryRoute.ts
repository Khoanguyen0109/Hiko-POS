import express from "express";
import {
    addToppingCategory,
    getToppingCategories,
    removeToppingCategory,
    updateToppingCategory,
} from "../controllers/toppingCategoryController.js";
import { isVerifiedUser } from "../middlewares/tokenVerification.js";

const router = express.Router();

router.use(isVerifiedUser);
router.get("/", getToppingCategories);
router.post("/", addToppingCategory);
router.put("/:id", updateToppingCategory);
router.delete("/:id", removeToppingCategory);

export default router;
