import { expect, test } from "vitest";
import type { Campaign } from "@/types/campaign";
import { campaignSchema, toFormValues, toPayload } from "./campaignSchema";
import type { CampaignFormInput } from "./campaignSchema";

const campaign: Campaign = {
  _id: "campaign-1",
  name: "Winter Spin",
  slug: "winter-spin",
  description: "Spin and win",
  startDate: "2026-12-25T17:00:00.000Z",
  endDate: "2026-12-26T16:59:59.999Z",
  maxPlaysPerPhone: 2,
  isActive: false,
  wheelSlots: [
    { label: "15% Off", rewardType: "percentage_discount", discountPercent: 15, weight: 20, color: "#b9d77a" },
    { label: "Free Tea", rewardType: "free_product", freeDish: { _id: "dish-2", name: "Tea" }, weight: 30, color: "#016d3b" },
    { label: "Try Again", rewardType: "no_prize", weight: 50, color: "#5d6b63" },
  ],
};
const input = toFormValues(campaign);

const errors = (values: Partial<CampaignFormInput>): unknown[] =>
  campaignSchema.safeParse({ ...input, ...values }).error?.issues.map(({ path, message }) => [path.join("."), message]) ??
  [];

/** The errors when the slot at `index` is changed. */
const slotErrors = (index: number, changes: Partial<CampaignFormInput["wheelSlots"][number]>): unknown[] =>
  errors({ wheelSlots: input.wheelSlots.map((slot, i) => (i === index ? { ...slot, ...changes } : slot)) });

test("a campaign goes through the form unchanged, and keeps its Vietnam days", () => {
  expect(toPayload(campaignSchema.parse(input), "edit")).toEqual({
    name: "Winter Spin",
    slug: "winter-spin",
    description: "Spin and win",
    startDate: "2026-12-26",
    endDate: "2026-12-26",
    maxPlaysPerPhone: 2,
    isActive: false,
    wheelSlots: [
      { label: "15% Off", rewardType: "percentage_discount", discountPercent: 15, weight: 20, color: "#b9d77a" },
      { label: "Free Tea", rewardType: "free_product", freeDish: "dish-2", weight: 30, color: "#016d3b" },
      { label: "Try Again", rewardType: "no_prize", weight: 50, color: "#5d6b63" },
    ],
  });
  // Older campaigns were saved at midnight UTC, which is the same day in Vietnam.
  expect(toFormValues({ ...campaign, endDate: "2026-12-26T00:00:00.000Z" }).endDate).toBe("2026-12-26");
});

test("a new campaign needs a name, a slug and the dish of its free drink", () => {
  expect(errors(toFormValues(null))).toEqual([
    ["name", "Name is required"],
    ["slug", "Slug is required"],
    ["wheelSlots.1.freeDish", "Free dish is required"],
  ]);
});

test("empty optional fields are left out of a create, and cleared by an update", () => {
  const cleared = { description: " ", startDate: "", endDate: "", maxPlaysPerPhone: "" };
  const values = campaignSchema.parse({ ...input, ...cleared });
  const created = toPayload(values, "create");
  expect(Object.keys(created).sort()).toEqual(["isActive", "maxPlaysPerPhone", "name", "slug", "wheelSlots"]);
  expect(created.maxPlaysPerPhone).toBe(1);
  expect(toPayload(values, "edit")).toMatchObject({ description: "", startDate: null, endDate: null });
});

test("applies the limits of the campaign", () => {
  expect(errors({ name: "x".repeat(101) })).toEqual([["name", "Name must be 100 characters or fewer"]]);
  expect(errors({ slug: "Winter spin" })).toEqual([["slug", "Slug must be lowercase letters, numbers, and hyphens"]]);
  expect(errors({ description: "x".repeat(501) })).toEqual([["description", "Description must be 500 characters or fewer"]]);
  expect(errors({ maxPlaysPerPhone: "0" })).toEqual([["maxPlaysPerPhone", "Max plays must be at least 1"]]);
  expect(errors({ maxPlaysPerPhone: "1.5" })).toEqual([["maxPlaysPerPhone", "Max plays must be a whole number"]]);
  expect(errors({ wheelSlots: input.wheelSlots.slice(0, 1) })).toEqual([
    ["wheelSlots", "At least 2 wheel slots are required"],
  ]);
});

test("can last one day or have one open end, but cannot end before it starts", () => {
  expect(errors({ startDate: "2026-12-26", endDate: "2026-12-26" })).toEqual([]);
  expect(errors({ startDate: "2026-12-26", endDate: "" })).toEqual([]);
  expect(errors({ startDate: "", endDate: "2026-12-26" })).toEqual([]);
  expect(errors({ startDate: "2026-12-26", endDate: "2026-12-25" })).toEqual([
    ["endDate", "End date cannot be before the start date"],
  ]);
});

test("applies the limits of a slot, at that slot", () => {
  expect(slotErrors(2, { label: " " })).toEqual([["wheelSlots.2.label", "Label is required"]]);
  expect(slotErrors(2, { label: "x".repeat(101) })).toEqual([["wheelSlots.2.label", "Label must be 100 characters or fewer"]]);
  expect(slotErrors(2, { color: "red" })).toEqual([["wheelSlots.2.color", "Valid hex color required"]]);
  expect(slotErrors(2, { weight: "" })).toEqual([["wheelSlots.2.weight", "Weight must be at least 1"]]);
  expect(slotErrors(2, { weight: "0" })).toEqual([["wheelSlots.2.weight", "Weight must be at least 1"]]);
  expect(slotErrors(2, { weight: "2.5" })).toEqual([["wheelSlots.2.weight", "Weight must be a whole number"]]);
});

test("a discount is a whole number from 1 to 100", () => {
  const path = "wheelSlots.0.discountPercent";
  expect(slotErrors(0, { discountPercent: "1" })).toEqual([]);
  expect(slotErrors(0, { discountPercent: "100" })).toEqual([]);
  expect(slotErrors(0, { discountPercent: "" })).toEqual([[path, "Discount % is required"]]);
  expect(slotErrors(0, { discountPercent: "-1" })).toEqual([[path, "Discount % must be at least 1"]]);
  expect(slotErrors(0, { discountPercent: "0" })).toEqual([[path, "Discount % must be at least 1"]]);
  expect(slotErrors(0, { discountPercent: "101" })).toEqual([[path, "Discount % cannot be more than 100"]]);
  expect(slotErrors(0, { discountPercent: "12.5" })).toEqual([[path, "Discount % must be a whole number"]]);
});

test("a slot ignores the values of other reward types", () => {
  expect(slotErrors(0, { rewardType: "no_prize", discountPercent: "NaN" })).toEqual([]);
  const wheelSlots = input.wheelSlots.map((slot) => ({ ...slot, rewardType: "no_prize" as const }));
  const payload = toPayload(campaignSchema.parse({ ...input, wheelSlots }), "edit");
  expect(payload.wheelSlots?.[0]).toEqual({ label: "15% Off", rewardType: "no_prize", weight: 20, color: "#b9d77a" });
  expect(payload.wheelSlots?.[1]).not.toHaveProperty("freeDish");
});

test("a slot whose dish was deleted asks for another one", () => {
  const [discount, freeTea] = campaign.wheelSlots;
  const values = toFormValues({ ...campaign, wheelSlots: [discount, { ...freeTea, freeDish: null }] });
  expect(errors(values)).toEqual([["wheelSlots.1.freeDish", "Free dish is required"]]);
});
