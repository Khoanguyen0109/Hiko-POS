import type { Types } from "mongoose";

import DishRecipe from "../models/dishRecipeModel.js";
import StorageItem from "../models/storageItemModel.js";
import Store from "../models/storeModel.js";
import ToppingRecipe from "../models/toppingRecipeModel.js";
import { calculateRecipeCost } from "./recipeService.js";

/**
 * Recipes are shared by every store. Each store still has its own recipe document,
 * because recipe lines point at that store's storage items (own cost and stock).
 * Storage items are matched between stores by code, then by exact name.
 */

type Id = Types.ObjectId | string;

interface SourceLine {
    storageItemId: Id;
    quantity: number;
    unit: string;
    notes?: string | null;
}

interface UserMeta {
    userId?: Id | null;
    userName?: string | null;
}

interface SourceRecipe {
    store: Id;
    ingredients: SourceLine[];
    sizeVariantRecipes?: Array<{
        size: string;
        ingredients: SourceLine[];
        otherCost?: number | null;
    }>;
    otherCost?: number | null;
    servings?: number | null;
    prepTime?: number | null;
    instructions?: string | null;
    notes?: string | null;
    isActive?: boolean | null;
    createdBy?: UserMeta | null;
    lastModifiedBy?: UserMeta | null;
}

export interface RecipeSyncResult {
    storeCount: number;
    /** Items the target store did not have; added hidden, with no stock. */
    createdItems: Array<{ storeId: string; code: string }>;
}

function allLines(recipe: SourceRecipe): SourceLine[] {
    return [
        ...recipe.ingredients,
        ...(recipe.sizeVariantRecipes ?? []).flatMap((variant) => variant.ingredients),
    ];
}

async function mapItemsToStore(
    recipe: SourceRecipe,
    targetStoreId: Id
): Promise<{ itemIds: Map<string, Id>; createdCodes: string[] }> {
    const sourceIds = [...new Set(allLines(recipe).map((line) => String(line.storageItemId)))];
    const sourceItems = await StorageItem.find({ _id: { $in: sourceIds }, store: recipe.store }).lean();
    if (sourceItems.length !== sourceIds.length) {
        throw new Error("Recipe uses a storage item that does not exist in its own store");
    }

    const targetItems = await StorageItem.find({
        store: targetStoreId,
        $or: [
            { code: { $in: sourceItems.map((item) => item.code) } },
            { name: { $in: sourceItems.map((item) => item.name) } },
        ],
    }).lean();
    const targetByCode = new Map<string, (typeof targetItems)[number]>();
    for (const item of targetItems) {
        const existing = targetByCode.get(item.code);
        if (!existing || (!existing.isActive && item.isActive)) {
            targetByCode.set(item.code, item);
        }
    }

    const itemIds = new Map<string, Id>();
    const createdCodes: string[] = [];
    for (const item of sourceItems) {
        const match =
            targetByCode.get(item.code) ?? targetItems.find((candidate) => candidate.name === item.name);
        if (match) {
            itemIds.set(String(item._id), match._id);
            continue;
        }

        const created = await StorageItem.create({
            store: targetStoreId,
            name: item.name,
            code: item.code,
            description: item.description,
            category: item.category,
            unit: item.unit,
            contentQuantity: item.contentQuantity,
            contentUnit: item.contentUnit,
            minStock: item.minStock,
            maxStock: item.maxStock,
            averageCost: item.averageCost,
            lastPurchaseCost: item.lastPurchaseCost,
            currentStock: 0,
            isActive: false,
        });
        itemIds.set(String(item._id), created._id);
        createdCodes.push(item.code);
    }

    return { itemIds, createdCodes };
}

async function buildStorePayload(recipe: SourceRecipe, targetStoreId: Id) {
    const { itemIds, createdCodes } = await mapItemsToStore(recipe, targetStoreId);
    const mapLines = (lines: SourceLine[]) =>
        lines.map((line) => ({
            storageItemId: itemIds.get(String(line.storageItemId)),
            quantity: line.quantity,
            unit: line.unit,
            notes: line.notes ?? undefined,
        }));

    return {
        createdCodes,
        payload: {
            ingredients: mapLines(recipe.ingredients),
            otherCost: recipe.otherCost ?? 0,
            servings: recipe.servings ?? 1,
            prepTime: recipe.prepTime ?? 0,
            instructions: recipe.instructions ?? "",
            notes: recipe.notes ?? "",
            isActive: recipe.isActive ?? true,
            lastModifiedBy: recipe.lastModifiedBy ?? recipe.createdBy ?? undefined,
        },
        sizeVariantRecipes: (recipe.sizeVariantRecipes ?? []).map((variant) => ({
            size: variant.size,
            ingredients: mapLines(variant.ingredients),
            otherCost: variant.otherCost ?? 0,
        })),
    };
}

export async function copyDishRecipeToStore(
    recipe: SourceRecipe & { dishId: Id },
    targetStoreId: Id
): Promise<string[]> {
    const { payload, sizeVariantRecipes, createdCodes } = await buildStorePayload(recipe, targetStoreId);
    const target =
        (await DishRecipe.findOne({ store: targetStoreId, dishId: recipe.dishId })) ??
        new DishRecipe({ store: targetStoreId, dishId: recipe.dishId, createdBy: recipe.createdBy ?? undefined });

    target.set({ ...payload, sizeVariantRecipes });
    await calculateRecipeCost(target as unknown as Parameters<typeof calculateRecipeCost>[0], targetStoreId);
    await target.save();
    return createdCodes;
}

export async function copyToppingRecipeToStore(
    recipe: SourceRecipe & { toppingId: Id },
    targetStoreId: Id
): Promise<string[]> {
    const { payload, createdCodes } = await buildStorePayload(recipe, targetStoreId);
    const target =
        (await ToppingRecipe.findOne({ store: targetStoreId, toppingId: recipe.toppingId })) ??
        new ToppingRecipe({
            store: targetStoreId,
            toppingId: recipe.toppingId,
            createdBy: recipe.createdBy ?? undefined,
        });

    target.set(payload);
    await calculateRecipeCost(target as unknown as Parameters<typeof calculateRecipeCost>[0], targetStoreId);
    await target.save();
    return createdCodes;
}

async function copyToOtherStores(
    sourceStoreId: Id,
    copy: (targetStoreId: Id) => Promise<string[]>
): Promise<RecipeSyncResult> {
    const stores = await Store.find({ _id: { $ne: sourceStoreId } }).select("_id").lean();
    const createdItems: RecipeSyncResult["createdItems"] = [];

    for (const store of stores) {
        const codes = await copy(store._id);
        createdItems.push(...codes.map((code) => ({ storeId: String(store._id), code })));
    }

    return { storeCount: stores.length, createdItems };
}

export function syncDishRecipeToAllStores(
    recipe: SourceRecipe & { dishId: Id }
): Promise<RecipeSyncResult> {
    return copyToOtherStores(recipe.store, (storeId) => copyDishRecipeToStore(recipe, storeId));
}

export function syncToppingRecipeToAllStores(
    recipe: SourceRecipe & { toppingId: Id }
): Promise<RecipeSyncResult> {
    return copyToOtherStores(recipe.store, (storeId) => copyToppingRecipeToStore(recipe, storeId));
}
