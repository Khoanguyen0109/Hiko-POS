import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import mongoose from "mongoose";
import { addStorageItem, updateStorageItem } from "../controllers/storageItemController.js";
import StorageItem from "../models/storageItemModel.js";
import Store from "../models/storeModel.js";

const user = { _id: new mongoose.Types.ObjectId(), name: "Tester", role: "Admin" };
let store: mongoose.Types.ObjectId;

const call = async (handler: typeof updateStorageItem, body: object, params = {}) => {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const next = jest.fn();
  await handler({ params, body, user, store: { _id: store } }, res, next);
  return next.mock.calls[0]?.[0];
};

const makeItem = (fields = {}) =>
  StorageItem.create({ store, name: "Matcha", code: "MATCHA", unit: "kg", description: "Green", ...fields });

beforeEach(async () => {
  await StorageItem.deleteMany({});
  store = (await Store.create({ name: "Item Store", code: `IT${Date.now()}`, isActive: true }))._id;
});

describe("updateStorageItem", () => {
  test("saves an item that is not counted in packages", async () => {
    const { _id } = await makeItem();
    const error = await call(updateStorageItem, { name: "Matcha A", unit: "kg", minStock: 0.25 }, { id: String(_id) });
    expect(error).toBeUndefined();
    expect(await StorageItem.findById(_id).lean()).toMatchObject({ name: "Matcha A", minStock: 0.25, contentQuantity: 0 });
  });

  test("saves such an item when all of its stored fields are sent back", async () => {
    const { _id } = await makeItem();
    const stored = await StorageItem.findById(_id).lean();
    expect(await call(updateStorageItem, { ...stored, isActive: false }, { id: String(_id) })).toBeUndefined();
    expect((await StorageItem.findById(_id).lean())?.isActive).toBe(false);
  });

  test("removes the content of an item that is no longer counted in packages", async () => {
    const { _id } = await makeItem({ unit: "box", contentQuantity: 1000, contentUnit: "ml" });
    expect(await call(updateStorageItem, { unit: "liter" }, { id: String(_id) })).toBeUndefined();
    expect(await StorageItem.findById(_id).lean()).toMatchObject({ unit: "liter", contentQuantity: 0, contentUnit: "" });
  });

  test.each([
    [{ unit: "box" }],
    [{ unit: "box", contentQuantity: 0, contentUnit: "ml" }],
    [{ unit: "box", contentQuantity: 1000 }],
    [{ unit: "kg", contentQuantity: -1, contentUnit: "ml" }],
  ])("refuses %j", async (body) => {
    const { _id } = await makeItem();
    expect(await call(updateStorageItem, body, { id: String(_id) })).toMatchObject({ status: 400 });
    expect((await StorageItem.findById(_id).lean())?.unit).toBe("kg");
  });

  test("clears the description, and keeps a limit and costs of 0", async () => {
    const { _id } = await makeItem({ averageCost: 10, lastPurchaseCost: 12 });
    const body = { description: "", minStock: 0, maxStock: 0, averageCost: 0, lastPurchaseCost: 0 };
    expect(await call(updateStorageItem, body, { id: String(_id) })).toBeUndefined();
    const saved = await StorageItem.findById(_id).lean();
    expect(saved).toMatchObject({ minStock: 0, maxStock: 0, averageCost: 0, lastPurchaseCost: 0 });
    expect(saved?.description).toBeUndefined();
  });
});

describe("addStorageItem", () => {
  test.each([
    [{ maxStock: 0 }, 0],
    [{}, 1000],
  ])("with %j saves a maximum of %d", async (body, maxStock) => {
    expect(await call(addStorageItem, { name: "Matcha", code: "MATCHA", unit: "kg", ...body })).toBeUndefined();
    expect((await StorageItem.findOne({ store }).lean())?.maxStock).toBe(maxStock);
  });
});
