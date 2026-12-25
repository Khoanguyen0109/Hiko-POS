import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import mongoose from "mongoose";
import { createPromotion, updatePromotion } from "../controllers/promotionController.js";
import "../models/categoryModel.js";
import "../models/dishModel.js";
import Promotion from "../models/promotionModel.js";
import "../models/toppingModel.js";

const store = { _id: new mongoose.Types.ObjectId() };

const savedPromotion = {
  store: store._id,
  name: "Weekend",
  description: "Every weekend",
  code: "WEEKEND20",
  type: "order_percentage",
  discount: { percentage: 20, fixedAmount: 5000 },
  discountType: "percentage",
  specificDishes: [new mongoose.Types.ObjectId()],
  categories: [new mongoose.Types.ObjectId()],
  conditions: {
    minOrderAmount: 50000,
    maxOrderAmount: 900000,
    timeSlots: [{ start: "08:00", end: "10:30" }],
    daysOfWeek: ["saturday"],
    usageLimit: 100,
    perCustomerLimit: 2,
  },
  startDate: "2027-01-01",
  endDate: "2027-01-31",
};

const update = async (id: unknown, body: object) => {
  const next = jest.fn();
  const response = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  await updatePromotion({ params: { id: String(id) }, body, store }, response, next);
  expect(next).not.toHaveBeenCalled();
  return Promotion.findById(id).lean();
};

describe("updating a promotion", () => {
  beforeEach(async () => {
    await Promotion.deleteMany({});
  });

  test("clears the optional fields", async () => {
    const { _id } = await Promotion.create(savedPromotion);
    const cleared = {
      description: "",
      discount: { percentage: 20, fixedAmount: null, uniformPrice: null },
      specificDishes: [],
      categories: [],
      conditions: {
        minOrderAmount: 0,
        maxOrderAmount: null,
        timeSlots: [],
        daysOfWeek: [],
        usageLimit: null,
        perCustomerLimit: null,
      },
    };
    expect(await update(_id, cleared)).toMatchObject({ ...cleared, name: "Weekend", code: "WEEKEND20" });
  });

  test("generates a new code when the code is cleared, as for a new promotion", async () => {
    const { _id } = await Promotion.create(savedPromotion);
    const updated = await update(_id, { code: "" });
    expect(updated?.code).toMatch(/^WEEKE\d{4}$/);
  });

  test.each(["", "  ", null])("generates a code when an update sends %j and the promotion has none", async (code) => {
    const { _id } = await Promotion.create(savedPromotion);
    await Promotion.collection.updateOne({ _id }, { $set: { code: "" } });
    expect((await update(_id, { code }))?.code).toMatch(/^WEEKE\d{4}$/);
  });

  test("leaves a promotion without a code as it is when an update does not send one", async () => {
    const { _id } = await Promotion.create(savedPromotion);
    await Promotion.collection.updateOne({ _id }, { $set: { code: "" } });
    expect((await update(_id, { priority: 2 }))?.code).toBe("");
  });

  test("keeps the code when an update does not send it", async () => {
    const { _id } = await Promotion.create(savedPromotion);
    expect(await update(_id, { name: "Holidays" })).toMatchObject({ name: "Holidays", code: "WEEKEND20" });
  });

  test("stores a day as 07:00 in Vietnam, also for the end of the promotion", async () => {
    const { _id } = await Promotion.create(savedPromotion);
    const updated = await update(_id, { startDate: "2027-02-01", endDate: "2027-02-01" });
    expect(updated?.startDate).toEqual(new Date("2027-02-01T00:00:00.000Z"));
    expect(updated?.endDate).toEqual(new Date("2027-02-01T00:00:00.000Z"));
  });
});

test("a new promotion cannot start and end on the same day", async () => {
  const next = jest.fn();
  const response = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const body = { ...savedPromotion, endDate: savedPromotion.startDate };
  await createPromotion({ body, store }, response, next);
  expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: "End date must be after start date" }));
});

describe("the generated code", () => {
  const otherStore = new mongoose.Types.ObjectId();
  const withoutCode = { ...savedPromotion, code: undefined };

  /** Stores a promotion for every code that can be generated for the name "Weekend". */
  const takeEveryCode = (owner: mongoose.Types.ObjectId) =>
    Promotion.collection.insertMany(
      Array.from({ length: 10000 }, (_, index) => ({
        store: owner,
        code: `WEEKE${String(index).padStart(4, "0")}`,
      }))
    );

  test("differs from the codes of the other promotions in the store", async () => {
    jest.spyOn(Date, "now").mockReturnValue(new Date("2027-01-05T00:00:01.234Z").getTime());
    const first = await Promotion.create(withoutCode);
    const second = await Promotion.create(withoutCode);
    expect(first.code).toBe("WEEKE1234");
    expect(second.code).toMatch(/^WEEKE\d{4}$/);
    expect(second.code).not.toBe(first.code);
  });

  test("may equal the code of a promotion in another store", async () => {
    await takeEveryCode(otherStore);
    expect((await Promotion.create(withoutCode)).code).toMatch(/^WEEKE\d{4}$/);
  });

  test("is given up after a number of attempts", async () => {
    await takeEveryCode(store._id);
    await expect(Promotion.create(withoutCode)).rejects.toMatchObject({
      status: 409,
      message: "Could not generate a promotion code. Please enter one.",
    });
  });
});
