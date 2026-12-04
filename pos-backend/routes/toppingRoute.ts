import express from "express";
import { getAllToppings, getToppingById, getToppingsByCategory, createTopping, updateTopping, deleteTopping, toggleToppingAvailability, getToppingStore, getToppingStores, saveToppingStores, upsertToppingStore } from "../controllers/toppingController.js";
import { isVerifiedUser, isAdmin, canManageStore } from "../middlewares/tokenVerification.js";
import { storeContext } from "../middlewares/storeContext.js";

const router = express.Router();

// Public routes (for ordering)
router.get("/", getAllToppings);
router.get("/by-category", getToppingsByCategory);
router.get("/:toppingId", getToppingById);

// Protected routes (require authentication)
router.use(isVerifiedUser);
router.use(storeContext);

router.get("/:toppingId/stores", isAdmin, getToppingStores);
router.put("/:toppingId/stores", isAdmin, saveToppingStores);
router.get("/:toppingId/store", getToppingStore);
router.put("/:toppingId/store", canManageStore, upsertToppingStore);

// Admin routes (for topping management)
router.post("/", createTopping);
router.put("/:toppingId", updateTopping);
router.delete("/:toppingId", deleteTopping);
router.patch("/:toppingId/toggle-availability", toggleToppingAvailability);

export default router;