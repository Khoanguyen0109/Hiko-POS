import { describe, expect, test } from "vitest";
import {
  CAMPAIGN_REWARD_TYPE,
  CAMPAIGN_REWARD_TYPE_LABEL,
  REWARD_PROGRAM_TYPE,
  REWARD_PROGRAM_TYPE_LABEL,
  VOUCHER_STATUS,
  VOUCHER_STATUS_LABEL,
} from "@/constants/campaign";
import { toOptions } from "@/shared/lib/options";

describe("campaign values", () => {
  test("match the values the backend stores", () => {
    expect(CAMPAIGN_REWARD_TYPE).toEqual({
      PERCENTAGE_DISCOUNT: "percentage_discount",
      FREE_PRODUCT: "free_product",
      NO_PRIZE: "no_prize",
    });
    expect(REWARD_PROGRAM_TYPE).toEqual({
      PERCENTAGE_DISCOUNT: "percentage_discount",
      FREE_DISH: "free_dish",
    });
    expect(VOUCHER_STATUS).toEqual({
      ACTIVE: "active",
      REDEEMED: "redeemed",
      EXPIRED: "expired",
    });
  });
});

describe("campaign labels", () => {
  test.each([
    ["CAMPAIGN_REWARD_TYPE", CAMPAIGN_REWARD_TYPE, CAMPAIGN_REWARD_TYPE_LABEL],
    ["REWARD_PROGRAM_TYPE", REWARD_PROGRAM_TYPE, REWARD_PROGRAM_TYPE_LABEL],
    ["VOUCHER_STATUS", VOUCHER_STATUS, VOUCHER_STATUS_LABEL],
  ])("cover every %s value", (_name, values, labels) => {
    expect(Object.keys(labels).sort()).toEqual(Object.values(values).sort());
  });

  test("keep the order and wording the screens already show", () => {
    expect(toOptions(CAMPAIGN_REWARD_TYPE_LABEL)).toEqual([
      { value: "percentage_discount", label: "Percentage discount" },
      { value: "free_product", label: "Free product" },
      { value: "no_prize", label: "Try again (no prize)" },
    ]);
    expect(toOptions(REWARD_PROGRAM_TYPE_LABEL)).toEqual([
      { value: "percentage_discount", label: "Percentage Discount" },
      { value: "free_dish", label: "Free Dish" },
    ]);
    expect(VOUCHER_STATUS_LABEL).toEqual({
      active: "Active",
      redeemed: "Already redeemed",
      expired: "Expired",
    });
  });
});
