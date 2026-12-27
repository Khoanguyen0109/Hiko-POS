// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  backend,
  click,
  customer,
  dishItem,
  failSaves,
  freeDishReward,
  messages,
  openOrder,
  ORDER_URL,
  percentReward,
  saves,
  settle,
  startBackend,
  textOf,
} from "./orderDetail.testUtils";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

const DAY = 24 * 60 * 60 * 1000;
const at = (days: number): string => new Date(Date.now() + days * DAY).toISOString();
const promotion = (name: string, type: string, changes: object = {}): Record<string, unknown> => ({
  _id: name,
  name,
  type,
  isActive: true,
  startDate: at(-1),
  endDate: at(1),
  ...changes,
});
const tenPercent = promotion("Ten", "order_percentage", {
  discount: { percentage: 10 },
  code: "TEN",
  conditions: { minOrderAmount: 50000 },
});

beforeEach(startBackend);
afterEach(cleanup);

const saved = (body: object): unknown[] => [["put", ORDER_URL, body]];
/** The choices of an open list. */
const choices = (): string[] => [...document.querySelectorAll(".cursor-pointer")].map(textOf);
const choose = (name: string): Promise<void> => click(screen.getByText(name));

describe("coupons", () => {
  test("lists those for a whole order that are valid now", async () => {
    backend.promotions = [
      tenPercent,
      promotion("Fixed", "order_fixed", { discount: { fixedAmount: 20000 } }),
      promotion("Pearls", "free_topping", { freeToppings: [{ name: "Pearls" }, { name: "Jelly" }], applicableSizes: ["Large"] }),
      promotion("Any topping", "free_topping"),
      promotion("No amount", "order_fixed"),
      promotion("Happy", "happy_hour", { discount: { percentage: 20 } }),
      promotion("Item", "item_percentage", { discount: { percentage: 20 } }),
      promotion("Item fixed", "item_fixed", { discount: { fixedAmount: 1000 } }),
      promotion("Off", "order_fixed", { isActive: false }),
      promotion("Over", "order_fixed", { endDate: at(-0.5) }),
      promotion("Later", "order_fixed", { startDate: at(0.5) }),
    ];
    await openOrder();
    expect(choices()).toEqual([]);
    await click("Available Coupons (5)");
    expect(choices()).toEqual([
      "Ten10% off • Min: 50.000 ₫Code: TEN",
      "Fixed20.000 ₫ off",
      "PearlsFree topping: Pearls, Jelly (Large)",
      "Any toppingFree topping",
      "No amountDiscount",
    ]);
    await click("Available Coupons (5)");
    expect(choices()).toEqual([]);
    expect(backend.requests.find(({ url }) => url === "/api/promotion")?.params).toEqual({ isActive: true, limit: 50 });
  });

  test("says when there are none", async () => {
    await openOrder();
    await click("Available Coupons (0)");
    expect(screen.queryByText("No coupons available")).not.toBeNull();
  });

  test("are applied at once, with the whole promotion", async () => {
    backend.promotions = [tenPercent];
    await openOrder();
    backend.beforeSave = () => {
      backend.order = { ...backend.order, appliedPromotions: [{ name: "Ten", type: "order_percentage", discountAmount: 12000 }] };
    };
    await click("Available Coupons (1)");
    await choose("Ten");
    expect(saves()).toEqual(saved({ appliedPromotions: [tenPercent] }));
    expect(messages()).toEqual([["success", "Coupon applied successfully!"]]);
    // The backend stores no amount to show here.
    expect(textOf(screen.getByRole("button", { name: "Remove coupon" }).parentElement)).toBe("TenDiscount");
  });

  test("can be chosen again after a failure", async () => {
    backend.promotions = [tenPercent];
    await openOrder();
    failSaves();
    await click("Available Coupons (1)");
    await choose("Ten");
    expect(messages()).toEqual([["error", "The server says no"]]);
    expect(screen.queryByRole("button", { name: "Available Coupons (1)" })).not.toBeNull();
  });

  test("are removed at once", async () => {
    await openOrder({ appliedPromotions: [tenPercent] });
    backend.beforeSave = () => {
      backend.order = { ...backend.order, appliedPromotions: [] };
    };
    await click("Remove coupon");
    expect(saves()).toEqual(saved({ appliedPromotions: [] }));
    expect(messages()).toEqual([["success", "Coupon removed successfully!"]]);
    expect(screen.queryByRole("button", { name: "Available Coupons (0)" })).not.toBeNull();
  });

  test("come back when they could not be removed", async () => {
    await openOrder({ appliedPromotions: [tenPercent] });
    failSaves();
    await click("Remove coupon");
    expect(messages()).toEqual([["error", "The server says no"]]);
    expect(screen.queryByRole("button", { name: "Remove coupon" })).not.toBeNull();
  });

  test.each([
    [{ percentage: 20 }, "20% off (Happy Hour)"],
    [{ fixedAmount: 5000 }, "5.000 ₫ off (Happy Hour)"],
    [{ uniformPrice: 25000 }, "25.000 ₫ each (Happy Hour)"],
    [undefined, "Happy Hour Special"],
  ])("an applied happy hour of %o", async (discount, text) => {
    await openOrder({ appliedPromotions: [promotion("Early", "happy_hour", { discount })] });
    const box = screen.getByRole("button", { name: "Remove coupon" }).parentElement;
    expect(textOf(box)).toBe(`EarlyHappy Hour${text}`);
    expect(box?.className).toContain("bg-orange-900/20");
  });

  test("a minimum of zero is not shown", async () => {
    backend.promotions = [promotion("Any", "order_fixed", { discount: { fixedAmount: 20000 }, conditions: { minOrderAmount: 0 } })];
    await openOrder();
    await click("Available Coupons (1)");
    expect(choices()).toEqual(["Any20.000 ₫ off"]);
  });
});

describe("rewards", () => {
  const rewardRequests = (): number => backend.requests.filter(({ url }) => url === "/api/customer/c1/rewards").length;

  beforeEach(() => {
    backend.rewards = { rewards: [percentReward, freeDishReward], progress: [] };
  });

  test("are open when the customer has some", async () => {
    await openOrder({ customer });
    expect(screen.queryByText("2 available")).not.toBeNull();
    expect(choices()).toEqual(["🎫Tenth order15% off orderTap to apply", "🍜Free tea1 free dish (cheapest)Tap to apply"]);
    await click("Available Rewards (2)");
    expect(choices()).toEqual([]);
  });

  test("says when there are none", async () => {
    backend.rewards = { rewards: [], progress: [] };
    await openOrder({ customer });
    expect(screen.queryByText("No rewards available")).toBeNull();
    await click("Available Rewards (0)");
    expect(screen.queryByText("No rewards available")).not.toBeNull();
  });

  const perPiece = { ...dishItem, pricePerQuantity: undefined, price: 50000, quantity: 4 };
  test.each<[string, object, object, number]>([
    ["Tenth order", percentReward, {}, 18000],
    ["Tenth order", percentReward, { bills: { subtotal: 33333 } }, 5000],
    ["Tenth order", percentReward, { bills: { total: 20000 } }, 3000],
    ["Tenth order", percentReward, { bills: undefined }, 0],
    // The backend calculates the amount itself; this one counts toppings and ignores the limit.
    ["Free tea", freeDishReward, {}, 10000],
    ["Free tea", freeDishReward, { items: [dishItem] }, 45000],
    ["Free tea", freeDishReward, { items: [perPiece] }, 12500],
    ["Free tea", freeDishReward, { items: [] }, 0],
  ])("%s of %o is applied to an order with %o", async (name, reward, changes, discountAmount) => {
    await openOrder({ customer, ...changes });
    const requestsBefore = rewardRequests();
    await choose(name);
    const { rewardProgramId: rewardProgram, type } = reward as typeof percentReward;
    expect(saves()).toEqual(saved({ appliedReward: { rewardProgram, type, discountAmount } }));
    expect(messages()).toEqual([["success", "Reward applied!"]]);
    expect(rewardRequests()).toBe(requestsBefore + 1);
  });

  const appliedReward = { rewardProgram: { _id: "p2" }, type: "free_dish", discountAmount: 45000 };

  test("an applied one can be removed", async () => {
    await openOrder({ customer, appliedReward });
    const button = screen.getByRole("button", { name: "Remove reward" });
    expect(textOf(button.parentElement)).toBe("🍜free dish-45.000 ₫");
    expect(screen.queryByText("2 available")).toBeNull();
    const requestsBefore = rewardRequests();
    await click(button);
    expect(saves()).toEqual(saved({ appliedReward: null }));
    expect(messages()).toEqual([["success", "Reward removed!"]]);
    expect(rewardRequests()).toBe(requestsBefore + 1);
  });

  test("a failure does not load them again", async () => {
    await openOrder({ customer });
    const requestsBefore = rewardRequests();
    failSaves("");
    await choose("Tenth order");
    expect(messages()).toEqual([["error", "Failed to apply reward"]]);
    expect(rewardRequests()).toBe(requestsBefore);
  });

  test("those of the previous customer are gone while those of the next one load", async () => {
    await openOrder({ customer });
    expect(screen.queryByText("2 available")).not.toBeNull();
    backend.beforeSave = () => {
      backend.order = { ...backend.order, customer: null };
    };
    await click("Remove customer");

    let answerRewards: (rewards: unknown) => void = () => undefined;
    backend.rewards = new Promise((resolve) => {
      answerRewards = resolve;
    });
    backend.customers = [{ _id: "c2", name: "Minh", phone: "0900000002" }];
    backend.beforeSave = () => {
      backend.order = { ...backend.order, customer: backend.customers[0] };
    };
    fireEvent.change(screen.getByPlaceholderText("Search by phone or name…"), { target: { value: "Minh" } });
    await click(await screen.findByText("Minh"));
    expect(choices()).toEqual([]);
    expect(screen.queryByText("2 available")).toBeNull();

    answerRewards({ rewards: [freeDishReward], progress: [] });
    await settle();
    expect(choices()).toEqual(["🍜Free tea1 free dish (cheapest)Tap to apply"]);
  });
});
