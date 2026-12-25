import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import mongoose from "mongoose";
import { addSpendingCategory, updateSpending, updateSpendingCategory } from "../controllers/spendingController.js";
import { Spending, SpendingCategory, Vendor } from "../models/spendingModel.js";

const store = new mongoose.Types.ObjectId();

const createResponse = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn() });

const clearAll = () =>
  Promise.all([Spending.deleteMany({}), SpendingCategory.deleteMany({}), Vendor.deleteMany({})]);

beforeEach(clearAll);

describe("updating a spending record", () => {
  const createSpending = async () => {
    const category = await SpendingCategory.create({ name: "Supplies" });
    const vendor = await Vendor.create({ store, name: "Tea House" });
    return Spending.create({
      store,
      title: "Matcha",
      amount: 100,
      category: category._id,
      vendor: vendor._id,
      vendorName: "Tea House",
      paymentDate: new Date("2026-12-26"),
      paymentReference: "TX1",
      receiptNumber: "R1",
    });
  };

  const update = async (id: unknown, body: Record<string, unknown>) => {
    const next = jest.fn();
    await updateSpending({ params: { id: String(id) }, body: { ...body }, store: { _id: store } }, createResponse(), next);
    return next;
  };

  test("clears the vendor and the date with null, and text with an empty value", async () => {
    const { _id, category } = await createSpending();
    const cleared = { vendor: null, paymentDate: null, vendorName: "", paymentReference: "", receiptNumber: "" };

    expect(await update(_id, cleared)).not.toHaveBeenCalled();
    expect(await Spending.findById(_id).lean()).toMatchObject({ ...cleared, title: "Matcha", amount: 100, category });
  });

  test("keeps the fields that are not sent", async () => {
    const { _id, vendor } = await createSpending();
    expect(await update(_id, { title: "Sencha" })).not.toHaveBeenCalled();
    expect(await Spending.findById(_id).lean()).toMatchObject({ title: "Sencha", vendor, receiptNumber: "R1" });
  });

  // On create, a typed name goes before the name of the vendor. An update must not lose it either.
  describe("with another vendor", () => {
    const vendorNameAfter = async (
      saved: { vendor?: null; vendorName?: string },
      body: { vendor?: "other" | null; vendorName?: string }
    ) => {
      await clearAll();
      const { _id } = await createSpending();
      await Spending.updateOne({ _id }, saved);
      const other = await Vendor.create({ store, name: "Milk Farm" });
      const next = await update(_id, { ...body, ...(body.vendor === "other" && { vendor: String(other._id) }) });
      expect(next).not.toHaveBeenCalled();
      return (await Spending.findById(_id).lean())?.vendorName;
    };

    test("replaces the copied name, also when the form sends it back", async () => {
      expect(await vendorNameAfter({}, { vendor: "other" })).toBe("Milk Farm");
      expect(await vendorNameAfter({}, { vendor: "other", vendorName: "Tea House" })).toBe("Milk Farm");
      expect(await vendorNameAfter({ vendor: null, vendorName: "" }, { vendor: "other", vendorName: "" })).toBe("Milk Farm");
    });

    test("clears the copied name together with the vendor", async () => {
      expect(await vendorNameAfter({}, { vendor: null })).toBe("");
      expect(await vendorNameAfter({}, { vendor: null, vendorName: "Tea House" })).toBe("");
    });

    test("keeps a name that was typed", async () => {
      expect(await vendorNameAfter({}, { vendor: "other", vendorName: "Market stall" })).toBe("Market stall");
      expect(await vendorNameAfter({}, { vendor: null, vendorName: "Market stall" })).toBe("Market stall");
      expect(await vendorNameAfter({ vendorName: "Market stall" }, { vendor: null })).toBe("Market stall");
      expect(await vendorNameAfter({ vendorName: "Market stall" }, { vendor: "other" })).toBe("Market stall");
    });

    test("leaves the name alone when the vendor stays the same", async () => {
      expect(await vendorNameAfter({}, { vendorName: "" })).toBe("");
      expect(await vendorNameAfter({}, { vendorName: "Market stall" })).toBe("Market stall");
    });
  });

  test("cannot remove the category", async () => {
    const { _id, category } = await createSpending();
    expect(await update(_id, { category: null })).toHaveBeenCalledWith(expect.any(Error));
    expect(await Spending.findById(_id).lean()).toMatchObject({ category });
  });
});

describe("spending categories", () => {
  const add = async (body: Record<string, unknown>) => {
    const next = jest.fn();
    await addSpendingCategory({ body }, createResponse(), next);
    expect(next).not.toHaveBeenCalled();
    return SpendingCategory.findOne({ name: body.name }).lean();
  };

  test("creates an inactive category", async () => {
    expect((await add({ name: "Rent", isActive: false }))?.isActive).toBe(false);
  });

  test("creates an active category by default", async () => {
    expect((await add({ name: "Rent" }))?.isActive).toBe(true);
  });

  test("clears the description", async () => {
    const { _id } = await SpendingCategory.create({ name: "Rent", description: "Monthly" });
    const next = jest.fn();
    await updateSpendingCategory({ params: { id: String(_id) }, body: { description: "" } }, createResponse(), next);
    expect(next).not.toHaveBeenCalled();
    expect((await SpendingCategory.findById(_id).lean())?.description).toBe("");
  });
});
