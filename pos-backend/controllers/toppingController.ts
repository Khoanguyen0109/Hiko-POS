// @ts-nocheck
import type { MongoFilter } from "../types/mongo.js";
import type { ToppingUpdatePayload } from "../types/topping.js";
import {
  isMongooseValidationError,
  mongooseValidationMessages,
} from "../utils/mongooseValidation.js";

import Topping from "../models/toppingModel.js";
import ToppingStore from "../models/toppingStoreModel.js";
import Store from "../models/storeModel.js";
import createHttpError from "http-errors";
import mongoose from "mongoose";
import {
  applyToppingStoreOverlay,
  isToppingVisibleAtStore,
  overlayByToppingId,
} from "../utils/resolveToppingForStore.js";
import { assertToppingCategoryExists, orderToppingGroups } from "../services/toppingCategoryService.js";

const storeIdFromRequest = (req) => {
  if (req.store && req.store._id) return String(req.store._id);
  const header = req.headers["x-store-id"];
  const value = Array.isArray(header) ? header[0] : header;
  if (typeof value === "string" && mongoose.Types.ObjectId.isValid(value)) return value;
  if (typeof req.query.store === "string" && mongoose.Types.ObjectId.isValid(req.query.store)) {
    return req.query.store;
  }
  return undefined;
};

async function withToppingOverlay(toppings, storeId) {
  const plain = toppings.map((topping) =>
    typeof topping.toObject === "function" ? topping.toObject() : topping
  );
  if (!storeId) {
    return plain.map((topping) => applyToppingStoreOverlay(topping, null));
  }
  const overlays = await ToppingStore.find({
    store: storeId,
    topping: { $in: plain.map((topping) => topping._id) },
  }).lean();
  const overlayMap = overlayByToppingId(overlays);
  return plain.map((topping) =>
    applyToppingStoreOverlay(topping, overlayMap.get(String(topping._id)) || null)
  );
}

// Get all toppings
const getAllToppings = async (req, res, next) => {
  try {
    const { category, available, sort = 'name' } = req.query;
    
    // Build filter object
    const filter: MongoFilter = {};
    const storeId = storeIdFromRequest(req);
    if (category) filter.category = category;
    if (!storeId && available !== undefined) filter.isAvailable = available === 'true';
    
    // Build sort object
    let sortObj: Record<string, 1 | -1> = {};
    switch (sort) {
      case 'price':
        sortObj = { price: 1 };
        break;
      case 'category':
        sortObj = { category: 1, name: 1 };
        break;
      case 'name':
      default:
        sortObj = { name: 1 };
        break;
    }
    
    const toppings = await withToppingOverlay(await Topping.find(filter).sort(sortObj).lean(), storeId);
    const visible = storeId && available !== undefined
      ? toppings.filter((topping) => topping.isAvailable === (available === "true"))
      : toppings;
    
    res.status(200).json({
      success: true,
      message: "Toppings retrieved successfully",
      data: visible
    });
  } catch (error) {
    next(error);
  }
};

// Get topping by ID
const getToppingById = async (req, res, next) => {
  try {
    const { toppingId } = req.params;
    
    if (!mongoose.Types.ObjectId.isValid(toppingId)) {
      const error = createHttpError(400, "Invalid topping ID");
      return next(error);
    }
    
    const topping = await Topping.findById(toppingId).lean();
    
    if (!topping) {
      const error = createHttpError(404, "Topping not found");
      return next(error);
    }
    
    res.status(200).json({
      success: true,
      message: "Topping retrieved successfully",
      data: topping
    });
  } catch (error) {
    next(error);
  }
};

// Get available toppings grouped by category
const getToppingsByCategory = async (req, res, next) => {
  try {
    const categoryStoreId = storeIdFromRequest(req);
    const toppings = await withToppingOverlay(
      await Topping.find({ isAvailable: true }).sort({ category: 1, name: 1 }).lean(),
      categoryStoreId
    );
    const availableToppings = toppings.filter((topping) => topping.isAvailable);
    
    // Group toppings by category
    const groupedToppings = availableToppings.reduce((acc, topping) => {
      if (!acc[topping.category]) {
        acc[topping.category] = [];
      }
      acc[topping.category].push(topping);
      return acc;
    }, {});
    
    const orderedToppings = await orderToppingGroups(groupedToppings);

    res.status(200).json({
      success: true,
      message: "Toppings grouped by category retrieved successfully",
      data: orderedToppings
    });
  } catch (error) {
    next(error);
  }
};

// Create new topping
const createTopping = async (req, res, next) => {
  try {
    const { name, description, price, category } = req.body;
    
    // Validate required fields
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      const error = createHttpError(400, "Topping name is required");
      return next(error);
    }
    
    if (!price || typeof price !== 'number' || price < 0) {
      const error = createHttpError(400, "Valid topping price is required");
      return next(error);
    }
    
    const canonicalCategory = await assertToppingCategoryExists(category);
    
    // Check if topping with same name already exists
    const existingTopping = await Topping.findOne({ 
      name: { $regex: new RegExp(`^${name.trim()}$`, 'i') }
    });
    
    if (existingTopping) {
      const error = createHttpError(409, "Topping with this name already exists");
      return next(error);
    }
    
    const toppingData = {
      name: name.trim(),
      description: description?.trim() || '',
      price,
      category: canonicalCategory
    };
    
    const topping = new Topping(toppingData);
    await topping.save();
    
    res.status(201).json({
      success: true,
      message: "Topping created successfully",
      data: topping
    });
  } catch (error: unknown) {
    if (isMongooseValidationError(error)) {
      const validationErrors = mongooseValidationMessages(error);
      const error400 = createHttpError(400, `Validation Error: ${validationErrors.join(', ')}`);
      return next(error400);
    }
    next(error);
  }
};

// Update topping
const updateTopping = async (req, res, next) => {
  try {
    const { toppingId } = req.params;
    const updateData = req.body;
    
    if (!mongoose.Types.ObjectId.isValid(toppingId)) {
      const error = createHttpError(400, "Invalid topping ID");
      return next(error);
    }
    
    // Check if topping exists
    const existingTopping = await Topping.findById(toppingId);
    if (!existingTopping) {
      const error = createHttpError(404, "Topping not found");
      return next(error);
    }
    
    // If updating name, check for duplicates
    if (updateData.name && updateData.name.trim() !== existingTopping.name) {
      const duplicateTopping = await Topping.findOne({
        name: { $regex: new RegExp(`^${updateData.name.trim()}$`, 'i') },
        _id: { $ne: toppingId }
      });
      
      if (duplicateTopping) {
        const error = createHttpError(409, "Topping with this name already exists");
        return next(error);
      }
    }
    
    // Clean and validate update data
    const cleanUpdateData: ToppingUpdatePayload = {};
    
    if (updateData.name) cleanUpdateData.name = updateData.name.trim();
    if (updateData.description !== undefined) cleanUpdateData.description = updateData.description.trim();
    if (updateData.price !== undefined) cleanUpdateData.price = updateData.price;
    if (updateData.category) {
      cleanUpdateData.category = await assertToppingCategoryExists(updateData.category);
    }
    if (updateData.isAvailable !== undefined) cleanUpdateData.isAvailable = updateData.isAvailable;
    
    const updatedTopping = await Topping.findByIdAndUpdate(
      toppingId,
      cleanUpdateData,
      { new: true, runValidators: true }
    );
    
    res.status(200).json({
      success: true,
      message: "Topping updated successfully",
      data: updatedTopping
    });
  } catch (error: unknown) {
    if (isMongooseValidationError(error)) {
      const validationErrors = mongooseValidationMessages(error);
      const error400 = createHttpError(400, `Validation Error: ${validationErrors.join(', ')}`);
      return next(error400);
    }
    next(error);
  }
};

// Delete topping
const deleteTopping = async (req, res, next) => {
  try {
    const { toppingId } = req.params;
    
    if (!mongoose.Types.ObjectId.isValid(toppingId)) {
      const error = createHttpError(400, "Invalid topping ID");
      return next(error);
    }
    
    const topping = await Topping.findById(toppingId);
    if (!topping) {
      const error = createHttpError(404, "Topping not found");
      return next(error);
    }
    
    await ToppingStore.deleteMany({ topping: toppingId });
    await Topping.findByIdAndDelete(toppingId);
    
    res.status(200).json({
      success: true,
      message: "Topping deleted successfully",
      data: topping
    });
  } catch (error) {
    next(error);
  }
};

// Toggle topping availability
const toggleToppingAvailability = async (req, res, next) => {
  try {
    const { toppingId } = req.params;
    
    if (!mongoose.Types.ObjectId.isValid(toppingId)) {
      const error = createHttpError(400, "Invalid topping ID");
      return next(error);
    }
    
    const topping = await Topping.findById(toppingId);
    if (!topping) {
      const error = createHttpError(404, "Topping not found");
      return next(error);
    }

    const storeId = storeIdFromRequest(req);
    if (!storeId) {
      const error = createHttpError(400, "Store selection required. Please select a store.");
      return next(error);
    }

    const overlay = await ToppingStore.findOne({ store: storeId, topping: toppingId }).lean();
    const currentlyAvailable = isToppingVisibleAtStore(topping, overlay);
    if (!currentlyAvailable && topping.isAvailable === false) {
      topping.isAvailable = true;
      await topping.save();
    }

    const updatedOverlay = await ToppingStore.findOneAndUpdate(
      { store: storeId, topping: toppingId },
      {
        $set: { isAvailable: !currentlyAvailable },
        $setOnInsert: { store: storeId, topping: toppingId },
      },
      { new: true, upsert: true, runValidators: true }
    );
    const [resolved] = await withToppingOverlay([topping.toObject()], storeId);
    
    res.status(200).json({
      success: true,
      message: `Topping ${resolved.isAvailable ? 'enabled' : 'disabled'} successfully`,
      data: { ...resolved, storeOverlay: updatedOverlay }
    });
  } catch (error) {
    next(error);
  }
};

const emptyToppingStore = {
  exists: false,
  isAvailable: true,
  price: null,
  cost: null,
};

const overlayUpdatesFromBody = (body) => {
  const updates: MongoFilter = {};
  if (body.isAvailable !== undefined) {
    updates.isAvailable = Boolean(body.isAvailable);
  }
  if (Object.prototype.hasOwnProperty.call(body, "price")) {
    if (body.price !== null && (typeof body.price !== "number" || body.price < 0)) {
      throw createHttpError(400, "Price must be a non-negative number!");
    }
    updates.price = body.price;
  }
  if (Object.prototype.hasOwnProperty.call(body, "cost")) {
    if (body.cost !== null && (typeof body.cost !== "number" || body.cost < 0)) {
      throw createHttpError(400, "Cost must be a non-negative number!");
    }
    updates.cost = body.cost;
  }
  return updates;
};

const writeToppingStoreOverlay = async (toppingId, storeId, body) => {
  if (body.inherit) {
    await ToppingStore.deleteOne({ store: storeId, topping: toppingId });
    return;
  }
  const updates = overlayUpdatesFromBody(body);
  const update: MongoFilter = { $setOnInsert: { store: storeId, topping: toppingId } };
  if (Object.keys(updates).length > 0) {
    update.$set = updates;
  }
  await ToppingStore.findOneAndUpdate(
    { store: storeId, topping: toppingId },
    update,
    { new: true, upsert: true, runValidators: true }
  );
};

const getToppingStore = async (req, res, next) => {
  try {
    const { toppingId } = req.params;
    const storeId = storeIdFromRequest(req);
    if (!storeId) {
      return next(createHttpError(400, "Store selection required. Please select a store."));
    }
    if (!mongoose.Types.ObjectId.isValid(toppingId)) {
      return next(createHttpError(400, "Invalid topping ID"));
    }
    const topping = await Topping.findById(toppingId).lean();
    if (!topping) {
      return next(createHttpError(404, "Topping not found"));
    }
    const overlay = await ToppingStore.findOne({ store: storeId, topping: toppingId }).lean();
    res.status(200).json({
      success: true,
      data: overlay ? { ...overlay, exists: true } : emptyToppingStore,
    });
  } catch (error) {
    next(error);
  }
};

const getToppingStores = async (req, res, next) => {
  try {
    const { toppingId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(toppingId)) {
      return next(createHttpError(400, "Invalid topping ID"));
    }
    const topping = await Topping.findById(toppingId).lean();
    if (!topping) {
      return next(createHttpError(404, "Topping not found"));
    }
    const stores = await Store.find({ isActive: true }).select("name code").sort({ name: 1 }).lean();
    const overlays = await ToppingStore.find({ topping: toppingId }).lean();
    const overlayMap = new Map(overlays.map((overlay) => [overlay.store.toString(), overlay]));
    res.status(200).json({
      success: true,
      data: stores.map((store) => {
        const overlay = overlayMap.get(store._id.toString());
        return {
          storeId: store._id.toString(),
          store: { _id: store._id, name: store.name, code: store.code },
          exists: Boolean(overlay),
          isAvailable: overlay ? overlay.isAvailable !== false : true,
          price: overlay?.price ?? null,
          cost: overlay?.cost ?? null,
        };
      }),
    });
  } catch (error) {
    next(error);
  }
};

const saveToppingStores = async (req, res, next) => {
  try {
    const { toppingId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(toppingId)) {
      return next(createHttpError(400, "Invalid topping ID"));
    }
    const overlays = req.body?.overlays;
    if (!Array.isArray(overlays)) {
      return next(createHttpError(400, "overlays must be an array!"));
    }
    const topping = await Topping.findById(toppingId);
    if (!topping) {
      return next(createHttpError(404, "Topping not found"));
    }
    const stores = await Store.find({ isActive: true }).select("_id").lean();
    const allowedStores = new Set(stores.map((store) => store._id.toString()));
    for (const [index, item] of overlays.entries()) {
      const storeId = typeof item?.storeId === "string" ? item.storeId : "";
      if (!mongoose.Types.ObjectId.isValid(storeId) || !allowedStores.has(storeId)) {
        return next(createHttpError(400, `Invalid store at overlays[${index}]`));
      }
      await writeToppingStoreOverlay(topping._id, storeId, item);
    }
    res.status(200).json({
      success: true,
      message: "Store topping settings saved!",
    });
  } catch (error) {
    next(error);
  }
};

const upsertToppingStore = async (req, res, next) => {
  try {
    const { toppingId } = req.params;
    const storeId = storeIdFromRequest(req);
    if (!storeId) {
      return next(createHttpError(400, "Store selection required. Please select a store."));
    }
    if (!mongoose.Types.ObjectId.isValid(toppingId)) {
      return next(createHttpError(400, "Invalid topping ID"));
    }
    const topping = await Topping.findById(toppingId);
    if (!topping) {
      return next(createHttpError(404, "Topping not found"));
    }
    await writeToppingStoreOverlay(topping._id, storeId, req.body);
    const overlay = await ToppingStore.findOne({ store: storeId, topping: toppingId }).lean();
    res.status(200).json({
      success: true,
      message: "Store topping settings saved!",
      data: overlay ? { ...overlay, exists: true } : emptyToppingStore,
    });
  } catch (error) {
    next(error);
  }
};

export {
  getAllToppings,
  getToppingById,
  getToppingsByCategory,
  createTopping,
  updateTopping,
  deleteTopping,
  toggleToppingAvailability,
  getToppingStore,
  getToppingStores,
  saveToppingStores,
  upsertToppingStore,
};