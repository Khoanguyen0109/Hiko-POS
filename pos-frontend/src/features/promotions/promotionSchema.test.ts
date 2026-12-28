import { describe, expect, test } from "vitest";
import type { DiscountType, PromotionType } from "@/constants/promotion";
import { INVALID_INPUT } from "@/shared/ui/form/formValues";
import type { Promotion } from "@/types/promotion";
import { getDiscountField, promotionSchemas, toFormValues, toPayload } from "./promotionSchema";
import type { PromotionFormInput } from "./promotionSchema";

const promotion: Promotion = {
  _id: "promotion-1",
  store: "store-1",
  name: "Weekend",
  description: "Every weekend",
  code: "WEEKEND20",
  type: "order_percentage",
  discount: { percentage: 20 },
  discountType: "percentage",
  applicableItems: "all_order",
  specificDishes: [],
  categories: [],
  freeToppings: [],
  applicableSizes: [],
  conditions: {
    minOrderAmount: 50000,
    maxOrderAmount: 900000,
    timeSlots: [{ start: "9:00", end: "10:30" }],
    daysOfWeek: ["saturday"],
    usageLimit: 100,
    perCustomerLimit: 2,
  },
  isActive: true,
  startDate: "2027-01-01T00:00:00.000Z",
  endDate: "2027-01-31T00:00:00.000Z",
  usageCount: 0,
  priority: 3,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

const makeInput = (changes: Partial<PromotionFormInput> = {}): PromotionFormInput => ({
  ...toFormValues(promotion),
  ...changes,
});

const errors = (changes: Partial<PromotionFormInput>, mode: "create" | "edit" = "edit"): Record<string, string> =>
  Object.fromEntries(
    promotionSchemas[mode]
      .safeParse(makeInput(changes))
      .error?.issues.map(({ path, message }) => [path.join("."), message]) ?? []
  );

const payload = (changes: Partial<PromotionFormInput>, mode: "create" | "edit" = "edit"): Record<string, unknown> =>
  toPayload(promotionSchemas[mode].parse(makeInput(changes)), mode);

test.each<[PromotionType, DiscountType, string | null]>([
  ["order_percentage", "uniform_price", "percentage"],
  ["item_percentage", "fixed_amount", "percentage"],
  ["order_fixed", "percentage", "fixedAmount"],
  ["item_fixed", "percentage", "fixedAmount"],
  ["happy_hour", "percentage", "percentage"],
  ["happy_hour", "fixed_amount", "fixedAmount"],
  ["happy_hour", "uniform_price", "uniformPrice"],
  ["free_topping", "percentage", null],
])("%s with discount type %s uses %s, and checks only that one", (type, discountType, field) => {
  expect(getDiscountField(type, discountType)).toBe(field);
  const empty = { type, discountType, percentage: "", fixedAmount: "", uniformPrice: "", freeToppings: ["topping-1"] };
  expect(Object.keys(errors(empty))).toEqual(field ? [field] : []);
});

test.each<[Partial<PromotionFormInput>, Record<string, string>]>([
  [{ percentage: "0" }, { percentage: "Valid percentage (1-100) is required" }],
  [{ percentage: "12.5" }, { percentage: "Percentage must be a whole number" }],
  [{ percentage: INVALID_INPUT }, { percentage: "Enter a valid number" }],
  [{ type: "order_fixed", fixedAmount: "0" }, { fixedAmount: "Valid fixed amount is required" }],
  [{ type: "order_fixed", fixedAmount: "1.005" }, { fixedAmount: "Fixed amount can have at most 2 decimals" }],
  [{ minOrderAmount: "-1" }, { minOrderAmount: "Minimum order amount cannot be negative" }],
  [{ maxOrderAmount: "0.001" }, { maxOrderAmount: "Maximum order amount can have at most 2 decimals" }],
  [{ usageLimit: "0" }, { usageLimit: "Usage limit must be at least 1" }],
  [{ perCustomerLimit: "1.5" }, { perCustomerLimit: "Per customer limit must be a whole number" }],
  [{ priority: "1.5" }, { priority: "Priority must be a whole number" }],
  [{ startDate: INVALID_INPUT }, { startDate: "Enter a valid date" }],
  [{ endDate: "2026-12-31" }, { endDate: "End date must be on or after start date" }],
  [{ timeSlots: [{ start: "10:00", end: "10:00" }] }, { "timeSlots.0.end": "End time must be after start time" }],
  [{ timeSlots: [{ start: INVALID_INPUT, end: "10:00" }] }, { "timeSlots.0.start": "Enter a valid time" }],
])("refuses %j", (changes, expected) => {
  expect(errors(changes)).toEqual(expected);
});

describe("limits of the backend", () => {
  test("texts", () => {
    expect(errors({ name: "n".repeat(100), code: "C".repeat(20), description: "d".repeat(500) })).toEqual({});
    expect(errors({ name: "n".repeat(101), code: "C".repeat(21), description: "d".repeat(501) })).toEqual({
      name: "Name must be 100 characters or fewer",
      code: "Code must be 20 characters or fewer",
      description: "Description must be 500 characters or fewer",
    });
  });

  test("a new promotion cannot start and end on the same day, a saved one can", () => {
    const day = { startDate: "2027-01-01", endDate: "2027-01-01" };
    expect(errors(day, "create")).toEqual({ endDate: "End date must be after start date" });
    expect(errors(day, "edit")).toEqual({});
  });
});

test("an update clears every optional field", () => {
  const cleared = {
    code: "",
    description: "",
    minOrderAmount: "",
    maxOrderAmount: "",
    usageLimit: "",
    perCustomerLimit: "",
    daysOfWeek: [],
    timeSlots: [],
    priority: "",
  };
  expect(payload(cleared)).toMatchObject({
    code: "",
    description: "",
    discount: { percentage: 20, fixedAmount: null, uniformPrice: null },
    specificDishes: [],
    categories: [],
    conditions: {
      minOrderAmount: 0,
      maxOrderAmount: null,
      usageLimit: null,
      perCustomerLimit: null,
      daysOfWeek: [],
      timeSlots: [],
    },
    priority: 0,
  });
  expect(payload(cleared, "create")).toEqual({
    name: "Weekend",
    type: "order_percentage",
    discountType: "percentage",
    discount: { percentage: 20 },
    applicableItems: "all_order",
    conditions: { daysOfWeek: [], timeSlots: [] },
    isActive: true,
    startDate: "2027-01-01",
    endDate: "2027-01-31",
    priority: 0,
  });
});

test("zero is a value, not an empty field", () => {
  const { conditions } = payload({ minOrderAmount: "0", maxOrderAmount: "0" }, "create");
  expect(conditions).toMatchObject({ minOrderAmount: 0, maxOrderAmount: 0 });
  const free = { ...promotion, discount: { percentage: 0 }, conditions: { ...promotion.conditions, minOrderAmount: 0 } };
  expect(toFormValues(free)).toMatchObject({ percentage: "0", fixedAmount: "", minOrderAmount: "0" });
});

test("leaves out an invalid amount of another type, whose error could not be shown", () => {
  const hidden = { type: "order_fixed", fixedAmount: "5000", percentage: "500", uniformPrice: INVALID_INPUT } as const;
  expect(payload(hidden, "create").discount).toEqual({ fixedAmount: 5000 });
  expect(payload(hidden).discount).toEqual({ fixedAmount: 5000 });
});

test("shows and keeps a stored time with one digit for the hour", () => {
  expect(payload({}).conditions).toMatchObject({ timeSlots: [{ start: "09:00", end: "10:30" }] });
});
