import { expect, test } from "vitest";
import type { RewardProgram } from "@/types/reward";
import { rewardProgramSchema, toFormValues, toPayload } from "./rewardProgramSchema";
import type { RewardProgramFormInput } from "./rewardProgramSchema";

const freeBowl: RewardProgram = {
  _id: "program-1",
  name: "Free bowl",
  description: "After ten dishes",
  type: "free_dish",
  dishThreshold: 10,
  cycleLength: 20,
  discountPercent: null,
  maxFreeDishValue: 50000,
  priority: 2,
  isActive: true,
  eligibleCategories: [{ _id: "category-1", name: "Tea", color: "#10B981" }],
};
const discount: Partial<RewardProgramFormInput> = { type: "percentage_discount", discountPercent: "15" };

const errors = (changes: Partial<RewardProgramFormInput>): unknown[] =>
  rewardProgramSchema
    .safeParse({ ...toFormValues(freeBowl), ...changes })
    .error?.issues.map(({ path, message }) => [path[0], message]) ?? [];

const payload = (changes: Partial<RewardProgramFormInput>, mode: "create" | "edit"): unknown =>
  toPayload(rewardProgramSchema.parse({ ...toFormValues(freeBowl), ...changes }), mode);

const savedBowl = {
  name: "Free bowl",
  description: "After ten dishes",
  type: "free_dish",
  dishThreshold: 10,
  cycleLength: 20,
  priority: 2,
  eligibleCategories: ["category-1"],
};

test("a program goes through the form unchanged", () => {
  expect(payload({}, "edit")).toEqual({ ...savedBowl, maxFreeDishValue: 50000 });
});

test("a new program gives a discount, and needs a name, threshold and discount", () => {
  expect(errors(toFormValues(null))).toEqual([
    ["name", "Name is required"],
    ["dishThreshold", "Dish threshold is required"],
    ["discountPercent", "Discount % is required"],
  ]);
});

test("sends only the field of its type, and does not check the other one", () => {
  expect(payload({ ...discount, maxFreeDishValue: "NaN" }, "edit")).toEqual({
    ...savedBowl,
    type: "percentage_discount",
    discountPercent: 15,
  });
  expect(payload({ discountPercent: "500" }, "edit")).toEqual({ ...savedBowl, maxFreeDishValue: 50000 });
});

test("empty optional fields are left out of a create, and cleared by an update", () => {
  const cleared = { description: " ", cycleLength: "", maxFreeDishValue: "", priority: "", eligibleCategories: [] };
  const required = { name: "Free bowl", type: "free_dish", dishThreshold: 10, priority: 0, eligibleCategories: [] };
  expect(payload(cleared, "create")).toEqual(required);
  expect(payload(cleared, "edit")).toEqual({ ...required, description: "", cycleLength: null, maxFreeDishValue: null });
  expect(payload({ maxFreeDishValue: "0" }, "create")).toMatchObject({ maxFreeDishValue: 0 });
});

test("applies the limits of each field", () => {
  expect(errors({ name: "x".repeat(101) })).toEqual([["name", "Name must be 100 characters or fewer"]]);
  expect(errors({ description: "x".repeat(501) })).toEqual([["description", "Description must be 500 characters or fewer"]]);
  expect(errors({ dishThreshold: "0" })).toEqual([["dishThreshold", "Dish threshold must be at least 1"]]);
  expect(errors({ dishThreshold: "2.5" })).toEqual([["dishThreshold", "Dish threshold must be a whole number"]]);
  expect(errors({ priority: "-1" })).toEqual([["priority", "Priority must be at least 0"]]);
  expect(errors({ maxFreeDishValue: "-1" })).toEqual([["maxFreeDishValue", "Max value must be at least 0"]]);
  expect(errors({ ...discount, discountPercent: "0" })).toEqual([["discountPercent", "Discount % must be at least 1"]]);
  expect(errors({ ...discount, discountPercent: "101" })).toEqual([["discountPercent", "Discount % cannot be more than 100"]]);
  expect(errors({ ...discount, discountPercent: "7.5" })).toEqual([["discountPercent", "Discount % must be a whole number"]]);
});

test("a cycle is at least as long as the threshold", () => {
  expect(errors({ cycleLength: "10" })).toEqual([]);
  expect(errors({ cycleLength: "9" })).toEqual([["cycleLength", "Cycle length cannot be less than the dish threshold"]]);
  expect(errors({ cycleLength: "9", dishThreshold: "" })).toEqual([["dishThreshold", "Dish threshold is required"]]);
});
