// @ts-nocheck
import { beforeEach, describe, expect, test } from "@jest/globals";
import request from "supertest";
import express from "express";
import mongoose from "mongoose";
import Category from "../models/categoryModel.js";
import Dish from "../models/dishModel.js";
import DishRecipe from "../models/dishRecipeModel.js";
import Order from "../models/orderModel.js";
import StorageItem from "../models/storageItemModel.js";
import Store from "../models/storeModel.js";
import Topping from "../models/toppingModel.js";
import ToppingRecipe from "../models/toppingRecipeModel.js";
import "../models/userModel.js";
import { addOrder } from "../controllers/orderController.js";
import { createOrUpdateRecipe, deleteRecipe } from "../controllers/dishRecipeController.js";
import { createOrUpdateToppingRecipe } from "../controllers/toppingRecipeController.js";
import { applyRecipesAcrossStores } from "../seeds/applyRecipesAcrossStores.js";
import globalErrorHandler from "../middlewares/globalErrorHandler.js";

let currentStore;
const app = express();
app.use(express.json());
app.use((req, _res, next) => {
    req.user = { _id: new mongoose.Types.ObjectId(), name: "Tester" };
    req.store = { _id: currentStore._id };
    next();
});
app.post("/recipe", createOrUpdateRecipe);
app.delete("/recipe/:dishId", deleteRecipe);
app.post("/topping-recipe", createOrUpdateToppingRecipe);
app.post("/order", addOrder);
app.use(globalErrorHandler);

const milk = (store, averageCost, extra = {}) =>
    StorageItem.create({
        store: store._id, name: "Milk", code: "SUATUOI", unit: "box",
        contentQuantity: 1000, contentUnit: "ml", averageCost, ...extra,
    });

describe("recipes shared by all stores", () => {
    let main, leloi, dish, topping, mainMilk, leloiMilk;

    beforeEach(async () => {
        main = await Store.create({ name: "Lê Văn Sỹ", code: "MAIN", isActive: false });
        leloi = await Store.create({ name: "Lê Lợi", code: "LELOI" });
        currentStore = main;
        const category = await Category.create({ name: "Matcha", color: "#016D3B", store: main._id });
        dish = await Dish.create({
            name: "Latte", price: 50000, category: category._id, hasSizeVariants: true,
            sizeVariants: [{ size: "Medium", price: 50000, isDefault: true }, { size: "Large", price: 60000 }],
        });
        topping = await Topping.create({ name: "Foam", price: 10000, category: "Extra" });
        mainMilk = await milk(main, 20000);
        leloiMilk = await milk(leloi, 30000);
    });

    const recipeBody = (item, quantity = 100) => ({
        dishId: String(dish._id),
        sizeVariantRecipes: [
            { size: "Medium", otherCost: 500, ingredients: [{ storageItemId: String(item._id), quantity, unit: "ml" }] },
            { size: "Large", otherCost: 500, ingredients: [{ storageItemId: String(item._id), quantity: quantity * 2, unit: "ml" }] },
        ],
    });
    const recipeAt = (store) => DishRecipe.findOne({ store: store._id, dishId: dish._id }).lean();

    test("saving in one store updates every store with its own items and costs", async () => {
        await request(app).post("/recipe").send(recipeBody(mainMilk)).expect(200);
        let copy = await recipeAt(leloi);
        expect(String(copy.sizeVariantRecipes[0].ingredients[0].storageItemId)).toBe(String(leloiMilk._id));
        expect(copy.sizeVariantRecipes[0].totalIngredientCost).toBeCloseTo(3000);
        expect((await recipeAt(main)).sizeVariantRecipes[0].totalIngredientCost).toBeCloseTo(2000);

        currentStore = leloi;
        await request(app).post("/recipe").send(recipeBody(leloiMilk, 200)).expect(200);
        copy = await recipeAt(main);
        expect(copy.sizeVariantRecipes[0].ingredients[0].quantity).toBe(200);
        expect(String(copy.sizeVariantRecipes[0].ingredients[0].storageItemId)).toBe(String(mainMilk._id));
        expect(await DishRecipe.countDocuments({ dishId: dish._id })).toBe(2);
    });

    test("deleting in one store removes it everywhere", async () => {
        await request(app).post("/recipe").send(recipeBody(mainMilk)).expect(200);
        await request(app).delete(`/recipe/${dish._id}`).expect(200);
        expect(await DishRecipe.countDocuments({ dishId: dish._id, isActive: true })).toBe(0);
    });

    test("hidden items still count, and a missing item is added hidden without stock", async () => {
        await StorageItem.updateOne({ _id: leloiMilk._id }, { isActive: false });
        const hvb = await Store.create({ name: "Huỳnh Văn Bánh", code: "HVB" });
        await request(app).post("/recipe").send(recipeBody(mainMilk)).expect(200);

        expect((await recipeAt(leloi)).sizeVariantRecipes[0].totalIngredientCost).toBeCloseTo(3000);
        const added = await StorageItem.findOne({ store: hvb._id, code: "SUATUOI" }).lean();
        expect(added).toMatchObject({ isActive: false, currentStock: 0 });
        expect((await recipeAt(hvb)).sizeVariantRecipes[0].totalIngredientCost).toBeCloseTo(2000);
    });

    test("an item with a different code but the same name is reused", async () => {
        await StorageItem.updateOne({ _id: leloiMilk._id }, { code: "MILK" });
        await request(app).post("/recipe").send(recipeBody(mainMilk)).expect(200);
        expect(await StorageItem.countDocuments({ store: leloi._id })).toBe(1);
        expect(String((await recipeAt(leloi)).sizeVariantRecipes[0].ingredients[0].storageItemId)).toBe(String(leloiMilk._id));
    });

    test("a shared topping recipe can be saved and reaches every store", async () => {
        await request(app)
            .post("/topping-recipe")
            .send({ toppingId: String(topping._id), ingredients: [{ storageItemId: String(mainMilk._id), quantity: 50, unit: "ml" }] })
            .expect(200);
        const copy = await ToppingRecipe.findOne({ store: leloi._id, toppingId: topping._id }).lean();
        expect(copy.totalIngredientCost).toBeCloseTo(1500);
    });

    test("an order records the cost of the store that sells it", async () => {
        await request(app).post("/recipe").send(recipeBody(mainMilk)).expect(200);
        currentStore = leloi;
        await request(app)
            .post("/order")
            .send({
                customerDetails: { name: "A", phone: "0900000000", guests: 1 },
                orderStatus: "pending",
                bills: { subtotal: 60000, total: 60000, tax: 0, totalWithTax: 60000 },
                items: [{ dishId: String(dish._id), name: "Latte", quantity: 1, pricePerQuantity: 60000, price: 60000, variant: { size: "Large" } }],
            })
            .expect(201);
        const order = await Order.findOne({ store: leloi._id }).lean();
        expect(order.items[0].variant.price).toBe(60000);
        expect(order.items[0].variant.cost).toBeCloseTo(6500);
    });

    test("the copy script fixes listed pack sizes, skips deleted dishes, and can be re-run", async () => {
        await DishRecipe.init();
        await ToppingRecipe.init();
        await DishRecipe.collection.createIndex({ dishId: 1 }, { unique: true });
        await ToppingRecipe.collection.createIndex({ toppingId: 1 }, { unique: true });
        await StorageItem.updateOne({ _id: leloiMilk._id }, { contentQuantity: 1, currentStock: 7 });
        const line = [{ storageItemId: mainMilk._id, quantity: 100, unit: "ml" }];
        await DishRecipe.create({ store: main._id, dishId: dish._id, sizeVariantRecipes: [{ size: "Medium", ingredients: line }] });
        await DishRecipe.create({ store: main._id, dishId: new mongoose.Types.ObjectId(), ingredients: line });

        await applyRecipesAcrossStores();
        expect(await DishRecipe.countDocuments({ store: leloi._id })).toBe(0);
        expect((await StorageItem.findById(leloiMilk._id)).contentQuantity).toBe(1);

        await applyRecipesAcrossStores({ execute: true });
        await applyRecipesAcrossStores({ execute: true });
        expect(await DishRecipe.countDocuments({ store: leloi._id })).toBe(1);
        expect((await recipeAt(leloi)).sizeVariantRecipes[0].totalIngredientCost).toBeCloseTo(3000);
        expect(await StorageItem.findById(leloiMilk._id).lean()).toMatchObject({
            contentQuantity: 1000, currentStock: 7, averageCost: 30000,
        });
    });
});
