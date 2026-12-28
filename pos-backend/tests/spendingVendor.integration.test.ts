import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import mongoose from "mongoose";
import { addVendor, updateVendor } from "../controllers/spendingController.js";
import { Vendor } from "../models/spendingModel.js";

const store = new mongoose.Types.ObjectId();

const createResponse = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn() });

describe("spending vendors", () => {
  beforeEach(async () => {
    await Vendor.deleteMany({});
  });

  test("creates an inactive vendor", async () => {
    const next = jest.fn();
    await addVendor({ body: { name: "Tea House", isActive: false }, store: { _id: store } }, createResponse(), next);

    expect(next).not.toHaveBeenCalled();
    expect((await Vendor.findOne({ store }).lean())?.isActive).toBe(false);
  });

  test("creates an active vendor by default", async () => {
    const next = jest.fn();
    await addVendor({ body: { name: "Tea House" }, store: { _id: store } }, createResponse(), next);

    expect(next).not.toHaveBeenCalled();
    expect((await Vendor.findOne({ store }).lean())?.isActive).toBe(true);
  });

  test("clears the phone of a vendor", async () => {
    const vendor = await Vendor.create({ store, name: "Tea House", phone: "0901234567" });
    const next = jest.fn();
    await updateVendor(
      { params: { id: String(vendor._id) }, body: { name: "Tea House", phone: "", isActive: true }, store: { _id: store } },
      createResponse(),
      next
    );

    expect(next).not.toHaveBeenCalled();
    expect((await Vendor.findById(vendor._id).lean())?.phone).toBe("");
  });
});
