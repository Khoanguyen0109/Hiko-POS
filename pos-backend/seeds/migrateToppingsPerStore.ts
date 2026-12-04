/**
 * Make toppings a shared catalog and give every store its own availability/price.
 *
 * Toppings created before per-store config belong to one store (or none).
 * Orders then reject them with "Topping is not available at this store".
 *
 * This script:
 * 1. Groups toppings that share a name into one catalog topping
 * 2. Writes a ToppingStore row for every store (keeps an existing row)
 * 3. Points recipes, promotions, dishes, and orders at the catalog topping
 * 4. Clears the legacy store field so the topping sells at every store
 *
 * Usage:
 *   npx tsx seeds/migrateToppingsPerStore.ts           # dry-run
 *   npx tsx seeds/migrateToppingsPerStore.ts --execute
 */
import "dotenv/config";
import mongoose from "mongoose";
import config from "../config/config.js";
import Store from "../models/storeModel.js";
import Topping from "../models/toppingModel.js";
import ToppingStore from "../models/toppingStoreModel.js";
import ToppingRecipe from "../models/toppingRecipeModel.js";
import Promotion from "../models/promotionModel.js";
import Dish from "../models/dishModel.js";
import Order from "../models/orderModel.js";

type IdLike = { toString(): string };

interface ToppingDoc {
    _id: IdLike;
    name?: string;
    store?: IdLike | null;
    price?: number;
    cost?: number | null;
    isAvailable?: boolean;
    createdAt?: Date;
}

const isDirect = process.argv[1]?.includes("migrateToppingsPerStore");

function normalizeName(name: string): string {
    return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function idString(value: IdLike | null | undefined): string | null {
    if (!value) return null;
    return value.toString();
}

export async function migrateToppingsPerStore({ execute = false } = {}): Promise<void> {
    const shouldConnect = mongoose.connection.readyState === 0;
    if (shouldConnect) {
        await mongoose.connect(config.databaseURI, { serverSelectionTimeoutMS: 15000 });
    }

    try {
        console.log(`Topping store migration: ${execute ? "EXECUTE" : "DRY-RUN"}`);

        const stores = await Store.find({}).select("_id name code").lean();
        const toppings = (await Topping.find({}).lean()) as ToppingDoc[];
        console.log(`Stores: ${stores.length}. Toppings: ${toppings.length}.`);

        if (stores.length === 0 || toppings.length === 0) {
            console.log("Nothing to migrate.");
            return;
        }

        const groups = new Map<string, ToppingDoc[]>();
        for (const topping of toppings) {
            const key = topping.name ? normalizeName(topping.name) : `id:${topping._id.toString()}`;
            const bucket = groups.get(key) || [];
            bucket.push(topping);
            groups.set(key, bucket);
        }

        let overlaysCreated = 0;
        let duplicatesRemoved = 0;
        let storesCleared = 0;

        for (const [name, group] of groups) {
            const sorted = [...group].sort((left, right) => {
                const leftTime = left.createdAt ? new Date(left.createdAt).getTime() : 0;
                const rightTime = right.createdAt ? new Date(right.createdAt).getTime() : 0;
                return leftTime - rightTime;
            });
            const canonical = sorted.find((topping) => !topping.store) || sorted[0];
            const duplicates = sorted.filter((topping) => topping._id.toString() !== canonical._id.toString());

            if (duplicates.length > 0) {
                console.log(`Merge "${name}": keep ${canonical._id.toString()}, drop ${duplicates.length} duplicate(s)`);
            }

            for (const store of stores) {
                const storeId = store._id.toString();
                const existing = await ToppingStore.findOne({
                    store: store._id,
                    topping: canonical._id,
                }).lean();
                if (existing) continue;

                const owned = group.find((topping) => idString(topping.store) === storeId);
                const source = owned || null;
                console.log(
                    `  ${store.code || store.name}: ${source ? `price ${source.price}, available ${source.isAvailable !== false}` : "inherit catalog, available"}`
                );
                if (!execute) {
                    overlaysCreated += 1;
                    continue;
                }

                await ToppingStore.create({
                    store: store._id,
                    topping: canonical._id,
                    isAvailable: source ? source.isAvailable !== false : true,
                    price: source && typeof source.price === "number" ? source.price : null,
                    cost: source && typeof source.cost === "number" ? source.cost : null,
                });
                overlaysCreated += 1;
            }

            if (!execute) {
                if (canonical.store) storesCleared += 1;
                duplicatesRemoved += duplicates.length;
                continue;
            }

            const anyAvailable = group.some((topping) => topping.isAvailable !== false);
            await Topping.updateOne(
                { _id: canonical._id },
                {
                    $unset: { store: 1 },
                    $set: { isAvailable: anyAvailable },
                }
            );
            if (canonical.store) storesCleared += 1;

            for (const duplicate of duplicates) {
                const fromId = duplicate._id;
                const toId = canonical._id;

                const recipes = await ToppingRecipe.find({ toppingId: fromId });
                for (const recipe of recipes) {
                    const conflict = await ToppingRecipe.findOne({
                        store: recipe.store,
                        toppingId: toId,
                    });
                    if (conflict) {
                        await ToppingRecipe.deleteOne({ _id: recipe._id });
                    } else {
                        recipe.toppingId = new mongoose.Types.ObjectId(toId.toString());
                        await recipe.save();
                    }
                }

                await Promotion.updateMany({ freeToppings: fromId }, { $addToSet: { freeToppings: toId } });
                await Promotion.updateMany({ freeToppings: fromId }, { $pull: { freeToppings: fromId } });

                await Dish.updateMany({ compatibleToppings: fromId }, { $addToSet: { compatibleToppings: toId } });
                await Dish.updateMany({ compatibleToppings: fromId }, { $pull: { compatibleToppings: fromId } });

                await Order.updateMany(
                    { "items.toppingId": fromId },
                    { $set: { "items.$[item].toppingId": toId } },
                    { arrayFilters: [{ "item.toppingId": fromId }] }
                );
                await Order.updateMany(
                    { "items.toppings.toppingId": fromId },
                    { $set: { "items.$[].toppings.$[topping].toppingId": toId } },
                    { arrayFilters: [{ "topping.toppingId": fromId }] }
                );

                await ToppingStore.deleteMany({ topping: fromId });
                await Topping.deleteOne({ _id: fromId });
                duplicatesRemoved += 1;
            }
        }

        console.log(
            `Overlays ${execute ? "created" : "to create"}: ${overlaysCreated}. ` +
            `Catalog store fields cleared: ${storesCleared}. ` +
            `Duplicates ${execute ? "removed" : "to remove"}: ${duplicatesRemoved}.`
        );
    } finally {
        if (shouldConnect) {
            await mongoose.disconnect();
        }
    }
}

if (isDirect) {
    migrateToppingsPerStore({ execute: process.argv.includes("--execute") })
        .then(() => process.exit(0))
        .catch((error: unknown) => {
            console.error("Topping migration failed:", error);
            process.exit(1);
        });
}
