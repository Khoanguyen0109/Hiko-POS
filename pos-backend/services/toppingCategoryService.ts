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

const highestSortOrder = async () => {
    const categories = await ToppingCategory.find().select("sortOrder").lean();
    return categories.reduce((highest, category) => (
        typeof category.sortOrder === "number" ? Math.max(highest, category.sortOrder) : highest
    ), -1);
};

const backfillSortOrder = async () => {
    const categories = await ToppingCategory.find().sort({ sortOrder: 1, name: 1 });
    let next = categories.reduce((highest, category) => (
        typeof category.sortOrder === "number" ? Math.max(highest, category.sortOrder) : highest
    ), -1) + 1;
    for (const category of categories) {
        if (typeof category.sortOrder === "number") continue;
        category.sortOrder = next;
        next += 1;
        await category.save();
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

    let next = (await highestSortOrder()) + 1;
    for (const name of names) {
        const nameKey = categoryNameKey(name);
        const existing = await ToppingCategory.findOne({ nameKey });
        if (existing) continue;
        try {
            await ToppingCategory.create({ name, nameKey, sortOrder: next });
            next += 1;
        } catch (error: unknown) {
            if (!isDuplicateKey(error)) throw error;
        }
    }
};

export const listToppingCategories = async () => {
    await ensureToppingCategories();
    await backfillSortOrder();
    return ToppingCategory.find().sort({ sortOrder: 1, name: 1 }).lean();
};

export const createToppingCategory = async (name: unknown) => {
    const trimmed = requireCategoryName(name);
    const nameKey = categoryNameKey(trimmed);
    const existing = await ToppingCategory.findOne({ nameKey });
    if (existing) {
        throw createHttpError(409, "Topping category already exists");
    }
    const sortOrder = (await highestSortOrder()) + 1;
    try {
        return await ToppingCategory.create({ name: trimmed, nameKey, sortOrder });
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

export const reorderToppingCategories = async (ids: unknown) => {
    if (!Array.isArray(ids)) {
        throw createHttpError(400, "Category order is invalid");
    }

    const categories = await ToppingCategory.find().sort({ sortOrder: 1, name: 1 });
    const byId = new Map(categories.map((category) => [String(category._id), category]));
    const ordered: typeof categories = [];
    const seen = new Set<string>();

    for (const id of ids) {
        if (typeof id !== "string" || !byId.has(id) || seen.has(id)) continue;
        seen.add(id);
        const category = byId.get(id);
        if (category) ordered.push(category);
    }

    if (ordered.length === 0) {
        throw createHttpError(400, "Category order is invalid");
    }

    for (const category of categories) {
        const id = String(category._id);
        if (!seen.has(id)) ordered.push(category);
    }

    await Promise.all(ordered.map((category, index) => {
        category.sortOrder = index;
        return category.save();
    }));

    return ToppingCategory.find().sort({ sortOrder: 1, name: 1 }).lean();
};

export const orderToppingGroups = async <T>(grouped: Record<string, T>) => {
    const categories = await ToppingCategory.find().sort({ sortOrder: 1, name: 1 }).select("name").lean();
    const ordered: Record<string, T> = {};
    const used = new Set<string>();
    const keys = Object.keys(grouped);

    for (const category of categories) {
        const match = keys.find((name) => categoryNameKey(name) === categoryNameKey(category.name));
        if (!match || used.has(match)) continue;
        ordered[match] = grouped[match];
        used.add(match);
    }

    for (const name of keys) {
        if (!used.has(name)) ordered[name] = grouped[name];
    }

    return ordered;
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
