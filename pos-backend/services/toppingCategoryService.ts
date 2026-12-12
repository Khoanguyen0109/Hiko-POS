import createHttpError from "http-errors";
import mongoose from "mongoose";
import ToppingCategory from "../models/toppingCategoryModel.js";
import Topping from "../models/toppingModel.js";

const DEFAULT_CATEGORY_NAMES = ["Kem", "Matcha"];
const MAX_NAME_LENGTH = 50;

const categoryNameKey = (name: string) => name.trim().toLowerCase();

const categoryNamePattern = (name: string) =>
    new RegExp(`^${name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");

const isDuplicateKey = (error: unknown): boolean =>
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000;

const requireCategoryName = (name: unknown): string => {
    if (typeof name !== "string" || name.trim().length === 0) {
        throw createHttpError(400, "Topping category name is required");
    }
    const trimmed = name.trim();
    if (trimmed.length > MAX_NAME_LENGTH) {
        throw createHttpError(400, "Topping category name must be at most 50 characters");
    }
    return trimmed;
};

const requireCategoryId = (id: string) => {
    if (!mongoose.Types.ObjectId.isValid(id)) {
        throw createHttpError(400, "Invalid topping category ID");
    }
};

export const ensureToppingCategories = async () => {
    const existingCount = await ToppingCategory.countDocuments();
    const distinct = await Topping.distinct("category");
    const names: string[] = existingCount === 0 ? [...DEFAULT_CATEGORY_NAMES] : [];
    for (const value of distinct) {
        if (typeof value === "string" && value.trim().length > 0) {
            names.push(value.trim());
        }
    }

    for (const name of names) {
        const nameKey = categoryNameKey(name);
        const existing = await ToppingCategory.findOne({ nameKey });
        if (existing) continue;
        try {
            await ToppingCategory.create({ name, nameKey });
        } catch (error: unknown) {
            if (!isDuplicateKey(error)) throw error;
        }
    }
};

export const listToppingCategories = async () => {
    await ensureToppingCategories();
    return ToppingCategory.find().sort({ name: 1 }).lean();
};

export const createToppingCategory = async (name: unknown) => {
    const trimmed = requireCategoryName(name);
    const nameKey = categoryNameKey(trimmed);
    const existing = await ToppingCategory.findOne({ nameKey });
    if (existing) {
        throw createHttpError(409, "Topping category already exists");
    }
    try {
        return await ToppingCategory.create({ name: trimmed, nameKey });
    } catch (error: unknown) {
        if (isDuplicateKey(error)) {
            throw createHttpError(409, "Topping category already exists");
        }
        throw error;
    }
};

export const renameToppingCategory = async (id: string, name: unknown) => {
    requireCategoryId(id);
    const trimmed = requireCategoryName(name);
    const category = await ToppingCategory.findById(id);
    if (!category) {
        throw createHttpError(404, "Topping category not found");
    }

    const nameKey = categoryNameKey(trimmed);
    const duplicate = await ToppingCategory.findOne({
        nameKey,
        _id: { $ne: category._id },
    });
    if (duplicate) {
        throw createHttpError(409, "Topping category already exists");
    }

    if (category.name !== trimmed) {
        await Topping.updateMany(
            { category: categoryNamePattern(category.name) },
            { $set: { category: trimmed } }
        );
    }

    category.name = trimmed;
    category.nameKey = nameKey;
    await category.save();
    return category;
};

export const deleteToppingCategory = async (id: string) => {
    requireCategoryId(id);
    const category = await ToppingCategory.findById(id);
    if (!category) {
        throw createHttpError(404, "Topping category not found");
    }

    const inUse = await Topping.countDocuments({
        category: categoryNamePattern(category.name),
    });
    if (inUse > 0) {
        const label = inUse === 1 ? "topping" : "toppings";
        throw createHttpError(409, `Category is used by ${inUse} ${label}`);
    }

    await category.deleteOne();
};

export const assertToppingCategoryExists = async (name: unknown) => {
    if (typeof name !== "string" || name.trim().length === 0) {
        throw createHttpError(400, "Topping category is required");
    }
    await ensureToppingCategories();
    const existing = await ToppingCategory.findOne({ nameKey: categoryNameKey(name) });
    if (!existing) {
        throw createHttpError(400, "Topping category does not exist");
    }
    return existing.name;
};
