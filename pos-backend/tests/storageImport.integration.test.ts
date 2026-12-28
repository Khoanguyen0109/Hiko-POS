import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import mongoose from "mongoose";
import { createStorageImport, updateStorageImport } from "../controllers/storageImportController.js";
import { Spending } from "../models/spendingModel.js";
import StorageImport from "../models/storageImportModel.js";
import StorageItem from "../models/storageItemModel.js";
import Supplier from "../models/supplierModel.js";

const user = { _id: new mongoose.Types.ObjectId(), name: "Tester" };
const store = new mongoose.Types.ObjectId();

const call = async (handler: typeof createStorageImport, body: object, params = {}) => {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const next = jest.fn();
  await handler({ params, body, user, store: { _id: store } }, res, next);
  return next.mock.calls[0]?.[0];
};

beforeEach(async () => {
  await Promise.all([StorageItem.deleteMany({}), StorageImport.deleteMany({}), Spending.deleteMany({})]);
});

describe("createStorageImport", () => {
  test("multiplies a quantity with decimals without rounding, and averages the cost", async () => {
    const item = await StorageItem.create({ store, name: "Matcha", code: "M", unit: "kg", currentStock: 1, averageCost: 100 });
    const body = { storageItemId: String(item._id), quantity: 2.25, unitCost: 150.5, source: "supplier" };
    expect(await call(createStorageImport, body)).toBeUndefined();

    expect(await StorageImport.findOne().lean()).toMatchObject({ quantity: 2.25, unitCost: 150.5, totalCost: 2.25 * 150.5 });
    expect(await Spending.findOne().lean()).toMatchObject({ amount: 2.25 * 150.5 });
    expect(await StorageItem.findById(item._id).lean()).toMatchObject({
      currentStock: 3.25,
      averageCost: (100 + 2.25 * 150.5) / 3.25,
      lastPurchaseCost: 150.5,
    });
  });
});

describe("updateStorageImport", () => {
  test("clears the supplier and the invoice with an empty value", async () => {
    const supplier = await Supplier.create({ store, name: "Tea House" });
    const item = await StorageItem.create({ store, name: "Matcha", code: "M", unit: "kg" });
    const record = await StorageImport.create({
      store,
      importNumber: "IMP-1",
      storageItemId: item._id,
      quantity: 1,
      unit: "kg",
      unitCost: 10,
      totalCost: 10,
      supplierId: supplier._id,
      supplierName: "Tea House",
      supplierInvoice: "INV-1",
      status: "pending",
    });

    expect(await call(updateStorageImport, { supplierId: "", supplierInvoice: "" }, { id: String(record._id) })).toBeUndefined();
    const saved = await StorageImport.findById(record._id).lean();
    for (const field of ["supplierId", "supplierName", "supplierInvoice"]) expect(saved).not.toHaveProperty(field);
  });
});
