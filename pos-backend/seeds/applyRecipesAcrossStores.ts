/**
 * Copy one store's recipes to every other store (default source: MAIN, Lê Văn Sỹ).
 * Lines are linked to each store's own storage items by code. Safe to re-run.
 *
 * It also corrects the Lê Lợi pack sizes that were missing or wrong. Stock counts and
 * purchase costs are never changed.
 *
 * Usage:
 *   node dist/seeds/applyRecipesAcrossStores.js             # dry-run
 *   node dist/seeds/applyRecipesAcrossStores.js --execute
 *   node dist/seeds/applyRecipesAcrossStores.js --source=MAIN
 */
import "dotenv/config";
import mongoose from "mongoose";
import config from "../config/config.js";
import Dish from "../models/dishModel.js";
import DishRecipe from "../models/dishRecipeModel.js";
import StorageItem from "../models/storageItemModel.js";
import Store from "../models/storeModel.js";
import Topping from "../models/toppingModel.js";
import ToppingRecipe from "../models/toppingRecipeModel.js";
import { copyDishRecipeToStore, copyToppingRecipeToStore } from "../services/recipeSharingService.js";
import { convertRecipeQtyToStockQty } from "../utils/unitConversion.js";

/** BOTBAP, BOTNEP, MUTCHUOI and HATCUNANG also differ, but may be real pack sizes. */
export const PACK_SIZE_FIXES: Record<string, string[]> = {
    LELOI: [
        "OATSIDE", "MATCHA", "LYNHO", "NAO", "ONGHUTNHO", "HOPDUNATCHA", "LYLON", "ONGHUTLON",
        "NUOCDUONG", "SAKURA", "KEMBEO", "MUTCAM", "MUTXOAI", "MUTDAU", "MUTKIWI", "MUTVIETQUOC",
        "TRALAI", "TRADEN", "SYRUPXOAI", "SYRUPCAM", "SYRUPKIWI", "SYRUPVAI", "SUATUOI", "LYCAFE",
        "CARAMEL",
    ],
};

/**
 * Before multi-store, each dish or topping could have only one recipe in total. That unique
 * index blocks per-store recipes, so drop it once the per-store unique index is in place.
 */
async function dropSingleStoreIndex(
    collection: mongoose.Collection,
    field: "dishId" | "toppingId",
    execute: boolean
): Promise<void> {
    const indexes = await collection.indexes();
    const legacy = indexes.find(
        (index) => index.unique && Object.keys(index.key).length === 1 && index.key[field] === 1
    );
    if (!legacy?.name) return;

    const hasPerStoreIndex = indexes.some(
        (index) => index.unique && Object.keys(index.key).join() === `store,${field}`
    );
    if (!hasPerStoreIndex) {
        throw new Error(`${collection.collectionName} has no unique store + ${field} index`);
    }
    console.log(`${execute ? "Drop" : "Would drop"} old index ${collection.collectionName}.${legacy.name}`);
    if (execute) await collection.dropIndex(legacy.name);
}

export async function applyRecipesAcrossStores({
    execute = false,
    sourceCode = "MAIN",
}: { execute?: boolean; sourceCode?: string } = {}): Promise<void> {
    console.log(`Recipe copy from ${sourceCode}: ${execute ? "EXECUTE" : "DRY-RUN"}`);

    const source = await Store.findOne({ code: sourceCode }).lean();
    if (!source) throw new Error(`Store ${sourceCode} not found`);
    const targets = await Store.find({ _id: { $ne: source._id } }).lean();

    await dropSingleStoreIndex(DishRecipe.collection, "dishId", execute);
    await dropSingleStoreIndex(ToppingRecipe.collection, "toppingId", execute);

    const allDishRecipes = await DishRecipe.find({ store: source._id, isActive: true }).lean();
    const allToppingRecipes = await ToppingRecipe.find({ store: source._id, isActive: true }).lean();
    const dishes = await Dish.find({ _id: { $in: allDishRecipes.map((r) => r.dishId) } }).select("name").lean();
    const toppings = await Topping.find({ _id: { $in: allToppingRecipes.map((r) => r.toppingId) } }).select("name").lean();
    const names = new Map([...dishes, ...toppings].map((row) => [String(row._id), row.name]));

    const dishRecipes = allDishRecipes.filter((r) => names.has(String(r.dishId)));
    const toppingRecipes = allToppingRecipes.filter((r) => names.has(String(r.toppingId)));
    const orphans = allDishRecipes.length + allToppingRecipes.length - dishRecipes.length - toppingRecipes.length;
    console.log(`Source: ${dishRecipes.length} dish, ${toppingRecipes.length} topping. Skipped (deleted dish/topping): ${orphans}`);

    const sourceItems = await StorageItem.find({ store: source._id }).lean();
    const sourceByCode = new Map(sourceItems.map((item) => [item.code, item]));
    const sourceById = new Map(sourceItems.map((item) => [String(item._id), item]));

    for (const target of targets) {
        console.log(`\n${target.code} (${target.name})`);
        const items = await StorageItem.find({ store: target._id }).lean();

        let packFixes = 0;
        for (const code of PACK_SIZE_FIXES[target.code] ?? []) {
            const from = sourceByCode.get(code);
            const item = items.find((row) => row.code === code);
            if (!from || !item || from.unit !== item.unit || !from.contentQuantity || !from.contentUnit) {
                console.log(`  ! pack size ${code}: not comparable, skipped`);
                continue;
            }
            if (item.contentQuantity === from.contentQuantity && item.contentUnit === from.contentUnit) continue;
            console.log(
                `  pack size ${code}: ${item.contentQuantity || 0}${item.contentUnit || ""} becomes ${from.contentQuantity}${from.contentUnit}`
            );
            if (execute) {
                await StorageItem.updateOne(
                    { _id: item._id },
                    { $set: { contentQuantity: from.contentQuantity, contentUnit: from.contentUnit } }
                );
            }
            item.contentQuantity = from.contentQuantity;
            item.contentUnit = from.contentUnit;
            packFixes += 1;
        }

        const problems = new Set<string>();
        for (const recipe of [...dishRecipes, ...toppingRecipes]) {
            const variants = "sizeVariantRecipes" in recipe ? recipe.sizeVariantRecipes : [];
            for (const line of [...recipe.ingredients, ...variants.flatMap((v) => v.ingredients)]) {
                const from = sourceById.get(String(line.storageItemId));
                if (!from) {
                    problems.add(`source item ${String(line.storageItemId)} missing`);
                    continue;
                }
                const item = items.find((row) => row.code === from.code);
                if (!item) problems.add(`${from.code} missing (will be added hidden)`);
                else if (convertRecipeQtyToStockQty(line.quantity, line.unit, item) === null) {
                    problems.add(`${from.code} cannot convert ${line.unit}`);
                }
            }
        }
        for (const problem of problems) console.log(`  ! ${problem}`);

        const existing =
            (await DishRecipe.countDocuments({ store: target._id })) +
            (await ToppingRecipe.countDocuments({ store: target._id }));
        console.log(`  pack sizes: ${packFixes}, problems: ${problems.size}, recipes already there: ${existing}`);
        if (!execute) continue;

        for (const recipe of dishRecipes) await copyDishRecipeToStore(recipe, target._id);
        for (const recipe of toppingRecipes) await copyToppingRecipeToStore(recipe, target._id);

        for (const recipe of await DishRecipe.find({ store: target._id, isActive: true }).lean()) {
            const costs = recipe.sizeVariantRecipes.length
                ? recipe.sizeVariantRecipes.map((v) => `${v.size} ${Math.round(v.totalIngredientCost + v.otherCost)}`)
                : [`${Math.round(recipe.totalIngredientCost + recipe.otherCost)}`];
            console.log(`  ${names.get(String(recipe.dishId)) ?? String(recipe.dishId)}: ${costs.join(", ")}`);
        }
        console.log(
            `  saved: ${await DishRecipe.countDocuments({ store: target._id, isActive: true })} dish, ` +
                `${await ToppingRecipe.countDocuments({ store: target._id, isActive: true })} topping`
        );
    }
}

if (process.argv[1]?.includes("applyRecipesAcrossStores")) {
    const sourceArg = process.argv.find((arg) => arg.startsWith("--source="));
    mongoose
        .connect(config.databaseURI, { serverSelectionTimeoutMS: 15000 })
        .then(() =>
            applyRecipesAcrossStores({
                execute: process.argv.includes("--execute"),
                sourceCode: sourceArg?.split("=")[1]?.toUpperCase() || "MAIN",
            })
        )
        .then(() => mongoose.disconnect())
        .then(() => process.exit(0))
        .catch((error: unknown) => {
            console.error("Recipe copy failed:", error);
            process.exit(1);
        });
}
