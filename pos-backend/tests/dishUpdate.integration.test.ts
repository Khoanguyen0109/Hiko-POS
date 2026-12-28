import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { saveDishStores, updateDish } from "../controllers/dishController.js";
import Category from "../models/categoryModel.js";
import Dish from "../models/dishModel.js";
import DishStore from "../models/dishStoreModel.js";
import Store from "../models/storeModel.js";
import { resolveDishForStore } from "../utils/resolveDishForStore.js";

let dishId: string;
let storeId: string;

const call = async (handler: typeof updateDish, body: object) => {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const next = jest.fn();
  await handler({ params: { id: dishId }, body }, res, next);
  return next.mock.calls[0]?.[0];
};

/** The cost of each saved size, by name. */
const costs = async () => {
  const dish = await Dish.findById(dishId).lean();
  return Object.fromEntries((dish?.sizeVariants ?? []).map(({ size, cost }) => [size, cost]));
};

beforeEach(async () => {
  await Promise.all([Dish.deleteMany({}), DishStore.deleteMany({}), Store.deleteMany({}), Category.deleteMany({})]);
  const store = await Store.create({ name: "Dish Store", code: "DISH", isActive: true });
  const category = await Category.create({ name: "Matcha", color: "#016D3B", store: store._id });
  const dish = await Dish.create({
    name: "Latte",
    price: 45000,
    category: category._id,
    hasSizeVariants: true,
    sizeVariants: [
      { size: "Medium", price: 45000, cost: 9000, isDefault: true },
      { size: "Large", price: 55000, cost: 12000 },
    ],
  });
  storeId = String(store._id);
  dishId = String(dish._id);
});

describe("updating a dish with sizes", () => {
  test("keeps the cost of sizes that are sent without one", async () => {
    const sizeVariants = [
      { size: "Medium", price: 46000, isDefault: false },
      { size: "Large", price: 55000, isDefault: true },
    ];
    expect(await call(updateDish, { hasSizeVariants: true, sizeVariants })).toBeUndefined();
    expect(await costs()).toEqual({ Medium: 9000, Large: 12000 });
    expect((await Dish.findById(dishId).lean())?.sizeVariants).toMatchObject(sizeVariants);
  });

  test("saves a cost that is sent, also 0", async () => {
    const sizeVariants = [
      { size: "Medium", price: 45000, cost: 0 },
      { size: "Large", price: 55000, cost: 13000 },
    ];
    expect(await call(updateDish, { hasSizeVariants: true, sizeVariants })).toBeUndefined();
    expect(await costs()).toEqual({ Medium: 0, Large: 13000 });
  });

  test("a new or renamed size does not take the cost of another one, and a removed size is gone", async () => {
    // Large became Small, and was moved to the front.
    const sizeVariants = [
      { size: "Small", price: 35000 },
      { size: "Medium", price: 45000 },
    ];
    expect(await call(updateDish, { hasSizeVariants: true, sizeVariants })).toBeUndefined();
    expect(await costs()).toEqual({ Small: 0, Medium: 9000 });
  });

  test("the costs stay with the names when two sizes swap them", async () => {
    const sizeVariants = [
      { size: "Large", price: 45000 },
      { size: "Medium", price: 55000 },
    ];
    expect(await call(updateDish, { hasSizeVariants: true, sizeVariants })).toBeUndefined();
    expect(await costs()).toEqual({ Large: 12000, Medium: 9000 });
  });
});

test("the prices of a store keep the costs that this store has for the sizes", async () => {
  await DishStore.create({ store: storeId, dish: dishId, sizeVariants: [{ size: "Large", price: 60000, cost: 14000 }] });
  const sizeVariants = [
    { size: "Large", price: 61000 },
    { size: "Medium", price: 47000 },
  ];
  expect(await call(saveDishStores, { overlays: [{ storeId, inherit: false, sizeVariants }] })).toBeUndefined();
  const saved = await DishStore.findOne({ store: storeId, dish: dishId }).lean();
  expect(saved?.sizeVariants).toMatchObject([
    { size: "Large", price: 61000, cost: 14000 },
    // Nobody gave a cost for this store.
    { size: "Medium", price: 47000, cost: null },
  ]);
});

test("the catalog cost counts for a store price without a cost, but an explicit 0 stays", async () => {
  const sizeVariants = [
    { size: "Medium", price: 47000 },
    { size: "Large", price: 61000, cost: 0 },
  ];
  const overlays = [{ storeId, inherit: false, sizeVariants }];
  expect(await call(saveDishStores, { overlays })).toBeUndefined();
  // The second time, the costs come from the stored prices.
  overlays[0].sizeVariants = sizeVariants.map(({ size, price }) => ({ size, price }));
  expect(await call(saveDishStores, { overlays })).toBeUndefined();
  const [dish, overlay] = await Promise.all([
    Dish.findById(dishId).lean(),
    DishStore.findOne({ store: storeId, dish: dishId }).lean(),
  ]);
  if (!dish) throw new Error("No dish");
  expect(resolveDishForStore(dish, overlay).sizeVariants).toMatchObject([
    { size: "Medium", price: 47000, cost: 9000 },
    { size: "Large", price: 61000, cost: 0 },
  ]);
});
