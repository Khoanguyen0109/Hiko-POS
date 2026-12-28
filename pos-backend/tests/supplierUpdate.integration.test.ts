import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import mongoose from "mongoose";
import { updateSupplier } from "../controllers/supplierController.js";
import Supplier from "../models/supplierModel.js";

describe("updateSupplier", () => {
  beforeEach(async () => {
    await Supplier.deleteMany({});
  });

  test("clears optional fields when another supplier has none", async () => {
    const store = new mongoose.Types.ObjectId();
    await Supplier.create({ store, name: "No code supplier" });
    const supplier = await Supplier.create({
      store,
      name: "Matcha supplier",
      code: "MATCHA-1",
      taxId: "123",
      phone: "0912345678",
    });

    const req = {
      params: { id: String(supplier._id) },
      body: { code: "", taxId: "", phone: "" },
      store: { _id: store },
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    await updateSupplier(req, res, next);

    expect(next).not.toHaveBeenCalled();
    const updated = await Supplier.findById(supplier._id).lean();
    expect(updated?.code).toBeUndefined();
    expect(updated?.taxId).toBeUndefined();
    expect(updated?.phone).toBeUndefined();
  });

  test("clears email, address and notes", async () => {
    const store = new mongoose.Types.ObjectId();
    const supplier = await Supplier.create({
      store,
      name: "Matcha supplier",
      email: "matcha@example.com",
      address: "1 Le Loi",
      notes: "Delivers on Monday",
    });

    const req = {
      params: { id: String(supplier._id) },
      body: { email: "", address: "", notes: "" },
      store: { _id: store },
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    await updateSupplier(req, res, next);

    expect(next).not.toHaveBeenCalled();
    const updated = await Supplier.findById(supplier._id).lean();
    expect(updated?.email).toBeUndefined();
    expect(updated?.address).toBeUndefined();
    expect(updated?.notes).toBeUndefined();
  });

  test("treats a blank code and tax ID as cleared", async () => {
    const store = new mongoose.Types.ObjectId();
    const supplier = await Supplier.create({
      store,
      name: "Matcha supplier",
      code: "MATCHA-1",
      taxId: "123",
    });

    const req = {
      params: { id: String(supplier._id) },
      body: { code: "  ", taxId: "  " },
      store: { _id: store },
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    await updateSupplier(req, res, next);

    expect(next).not.toHaveBeenCalled();
    const updated = await Supplier.findById(supplier._id).lean();
    expect(updated?.code).toBeUndefined();
    expect(updated?.taxId).toBeUndefined();
  });

  test("still rejects a code used by another supplier", async () => {
    const store = new mongoose.Types.ObjectId();
    await Supplier.create({ store, name: "Tea supplier", code: "TEA-1" });
    const supplier = await Supplier.create({ store, name: "Matcha supplier" });

    const req = {
      params: { id: String(supplier._id) },
      body: { code: "tea-1" },
      store: { _id: store },
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    await updateSupplier(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 400,
        message: "Supplier with this code already exists",
      })
    );
  });
});
