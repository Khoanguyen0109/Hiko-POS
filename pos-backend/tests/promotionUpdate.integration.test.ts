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
