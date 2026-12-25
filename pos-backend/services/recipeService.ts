import type { Types } from "mongoose";

import Dish from "../models/dishModel.js";
import DishRecipe from "../models/dishRecipeModel.js";
import StorageItem from "../models/storageItemModel.js";
import Topping from "../models/toppingModel.js";
import ToppingRecipe from "../models/toppingRecipeModel.js";
import { calculateLineCost, getCostPerRecipeUnit } from "../utils/unitConversion.js";

interface RecipeLineInput {
    storageItemId: Types.ObjectId | string;
    quantity: number;
    unit: string;
    notes?: string | null;
    costPerUnit?: number;
    lineCost?: number;
}

interface SizeVariantRecipeInput {
    size: string;
    ingredients: RecipeLineInput[];
    totalIngredientCost?: number;
    otherCost?: number;
}

type RecipeDocument = {
    ingredients: RecipeLineInput[];
    sizeVariantRecipes?: SizeVariantRecipeInput[];
    servings: number;
    totalIngredientCost: number;
    otherCost?: number;
    costPerServing: number;
    lastCostUpdate: Date;
    save(): Promise<unknown>;
};

export function getRecipeTotalCost(
    ingredientCost: number,
    otherCost = 0
): number {
    return ingredientCost + (otherCost || 0);
}

async function loadStorageItemCosts(
    storeId: Types.ObjectId | string,
    lines: RecipeLineInput[]
): Promise<Map<string, { unit: string; averageCost: number; contentQuantity?: number; contentUnit?: string }>> {
    const ids = [...new Set(lines.map((line) => String(line.storageItemId)))];
    const items = await StorageItem.find({
        _id: { $in: ids },
        store: storeId,
    }).select("_id unit averageCost contentQuantity contentUnit");

    const costMap = new Map<string, { unit: string; averageCost: number; contentQuantity?: number; contentUnit?: string }>();
    for (const item of items) {
        costMap.set(String(item._id), {
            unit: item.unit,
            averageCost: item.averageCost ?? 0,
            contentQuantity: item.contentQuantity ?? 0,
            contentUnit: item.contentUnit || "",
        });
    }

    return costMap;
}

function calculateLinesCost(
    lines: RecipeLineInput[],
    costMap: Map<string, { unit: string; averageCost: number; contentQuantity?: number; contentUnit?: string }>
): number {
    let total = 0;

    for (const line of lines) {
        const itemCost = costMap.get(String(line.storageItemId));
        if (!itemCost) {
            line.costPerUnit = 0;
            line.lineCost = 0;
            continue;
        }

        line.costPerUnit = getCostPerRecipeUnit(itemCost, line.unit);
        line.lineCost = calculateLineCost(line.quantity, line.unit, itemCost);
        total += line.lineCost;
    }

    return total;
}

export async function calculateRecipeCost(
    recipe: RecipeDocument,
    storeId: Types.ObjectId | string
): Promise<RecipeDocument> {
    const allLines = [
        ...recipe.ingredients,
        ...(recipe.sizeVariantRecipes ?? []).flatMap((variant) => variant.ingredients),
    ];
    const costMap = await loadStorageItemCosts(storeId, allLines);

    recipe.totalIngredientCost = calculateLinesCost(recipe.ingredients, costMap);
    const otherCost = recipe.otherCost ?? 0;
    recipe.costPerServing =
        recipe.servings > 0
            ? getRecipeTotalCost(recipe.totalIngredientCost, otherCost) / recipe.servings
            : getRecipeTotalCost(recipe.totalIngredientCost, otherCost);

    for (const variant of recipe.sizeVariantRecipes ?? []) {
        variant.totalIngredientCost = calculateLinesCost(variant.ingredients, costMap);
    }

    recipe.lastCostUpdate = new Date();
    return recipe;
}

/** Updates the shared catalog cost, which is only a fallback for stores without a recipe. */
export async function updateDishCostsFromRecipe(
    dishId: Types.ObjectId | string,
    storeId?: Types.ObjectId | string
): Promise<void> {
    const dish = await Dish.findById(dishId);
    const recipe = await DishRecipe.findOne({
        dishId,
        isActive: true,
        ...(storeId ? { store: storeId } : {}),
    });

    if (!dish || !recipe) {
        return;
    }

    if (dish.hasSizeVariants && dish.sizeVariants.length > 0) {
        for (const variant of dish.sizeVariants) {
            const recipeVariant = recipe.sizeVariantRecipes.find(
                (entry) => entry.size === variant.size
            );
            variant.cost = getRecipeTotalCost(
                recipeVariant?.totalIngredientCost ?? 0,
                recipeVariant?.otherCost ?? 0
            );
        }
    } else {
        dish.cost = getRecipeTotalCost(
            recipe.totalIngredientCost || 0,
            recipe.otherCost || 0
        ) || recipe.costPerServing || 0;
    }

    await dish.save();
}

export function getRecipeForSize(
    recipe: {
        ingredients: RecipeLineInput[];
        sizeVariantRecipes: SizeVariantRecipeInput[];
        totalIngredientCost: number;
        otherCost?: number;
    },
    size: string | null | undefined
): { ingredients: RecipeLineInput[]; totalCost: number } {
    if (!size || recipe.sizeVariantRecipes.length === 0) {
        return {
            ingredients: recipe.ingredients,
            totalCost: getRecipeTotalCost(recipe.totalIngredientCost, recipe.otherCost),
        };
    }

    const variant = recipe.sizeVariantRecipes.find((entry) => entry.size === size);
    if (variant) {
        return {
            ingredients: variant.ingredients,
            totalCost: getRecipeTotalCost(variant.totalIngredientCost ?? 0, variant.otherCost),
        };
    }

    return {
        ingredients: recipe.ingredients,
        totalCost: getRecipeTotalCost(recipe.totalIngredientCost, recipe.otherCost),
    };
}

export async function recalculateAllRecipeCosts(
    storeId: Types.ObjectId | string
): Promise<number> {
    const recipes = await DishRecipe.find({ store: storeId, isActive: true });
    let updated = 0;

    for (const recipe of recipes) {
        await calculateRecipeCost(recipe as RecipeDocument, storeId);
        await recipe.save();
        await updateDishCostsFromRecipe(recipe.dishId, storeId);
        updated += 1;
    }

    return updated;
}

export async function updateToppingCostsFromRecipe(
    toppingId: Types.ObjectId | string,
    storeId?: Types.ObjectId | string
): Promise<void> {
    const topping = await Topping.findById(toppingId);
    const recipe = await ToppingRecipe.findOne({
        toppingId,
        isActive: true,
        ...(storeId ? { store: storeId } : {}),
    });

    if (!topping || !recipe) {
        return;
    }

    topping.cost = getRecipeTotalCost(
        recipe.totalIngredientCost || 0,
        recipe.otherCost || 0
    ) || recipe.costPerServing || 0;
    await topping.save();
}

export async function recalculateAllToppingRecipeCosts(
    storeId: Types.ObjectId | string
): Promise<number> {
    const recipes = await ToppingRecipe.find({ store: storeId, isActive: true });
    let updated = 0;

    for (const recipe of recipes) {
        await calculateRecipeCost(recipe as RecipeDocument, storeId);
        await recipe.save();
        await updateToppingCostsFromRecipe(recipe.toppingId, storeId);
        updated += 1;
    }

    return updated;
}
