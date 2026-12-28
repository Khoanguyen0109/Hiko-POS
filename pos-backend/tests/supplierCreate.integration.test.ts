import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import mongoose from "mongoose";
import { addSupplier } from "../controllers/supplierController.js";
import Supplier from "../models/supplierModel.js";

const store = new mongoose.Types.ObjectId();

const create = async (body: Record<string, unknown>) => {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const next = jest.fn();
  await addSupplier({ body, store: { _id: store } }, res, next);
  expect(next).not.toHaveBeenCalled();
  return Supplier.findOne({ store }).lean();
};

describe("addSupplier", () => {
  beforeEach(async () => {
    await Supplier.deleteMany({});
  });

  test("creates an inactive supplier", async () => {
    expect((await create({ name: "Matcha supplier", isActive: false }))?.isActive).toBe(false);
  });

  test("creates an active supplier by default", async () => {
    expect((await create({ name: "Matcha supplier" }))?.isActive).toBe(true);
  });
});
