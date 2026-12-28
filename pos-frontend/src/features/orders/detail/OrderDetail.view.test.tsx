// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { USER_ROLE } from "@/constants/roles";
import type { UserRole } from "@/constants/roles";
import { V2_UI_STORAGE_KEY } from "@/utils/featureFlags";
import {
  backend,
  click,
  customer,
  dishItem,
  messages,
  openOrder,
  panel,
  startBackend,
  textOf,
} from "./orderDetail.testUtils";
import { answerRequests } from "@/pages/renderPage.testUtils";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

beforeEach(startBackend);
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const has = (name: string): boolean => screen.queryByRole("button", { name }) !== null;
const isMarked = (name: string, color: string): boolean =>
  screen.getByRole("button", { name }).className.includes(`bg-${color}-600`);

const { ADMIN, STORE_MANAGER, USER } = USER_ROLE;
const STATUSES = ["pending", "progress", "ready", "completed", "cancelled"];

describe.each<UserRole>([ADMIN, STORE_MANAGER, USER])("for %s", (role) => {
  test.each(STATUSES)("the actions of a %s order", async (orderStatus) => {
    await openOrder({ orderStatus }, { role });
    for (const name of ["Cash Payment", "Banking", "Cancel Order"]) expect(has(name)).toBe(true);
    expect(has("Show QR")).toBe(orderStatus !== "cancelled");
    expect(has("Edit Order")).toBe(orderStatus === "progress");
    expect(has("Delete Order (Admin)")).toBe(["pending", "cancelled"].includes(orderStatus) && role !== USER);
    expect(has("Update Vendor")).toBe(false);
    // The page has never printed; that happens in the invoice after an order.
    expect(screen.queryByRole("button", { name: /print/i })).toBeNull();
  });
});

test.each(
  STATUSES.flatMap((status) => [null, "Cash", "Banking", "Card"].map((method) => [status, method] as const))
)("the marked action of a %s order paid with %s", async (orderStatus, paymentMethod) => {
  await openOrder({ orderStatus, paymentMethod });
  const isCompleted = orderStatus === "completed";
  expect(isMarked("Cash Payment", "green")).toBe(isCompleted && paymentMethod === "Cash");
  expect(isMarked("Banking", "blue")).toBe(isCompleted && paymentMethod === "Banking");
  expect(isMarked("Cancel Order", "red")).toBe(orderStatus === "cancelled");
});

test.each([
  ["None", "Direct", "blue"],
  ["Shopee", "Shopee", "orange"],
  ["Grab", "Grab", "blue"],
  ["BeFood", "BeFood", "purple"],
  ["XanhSM", "XanhSM", "teal"],
])("marks the vendor %s", async (thirdPartyVendor, name, color) => {
  await openOrder({ thirdPartyVendor });
  expect(isMarked(name, color)).toBe(true);
  const vendors = ["Direct", "Shopee", "Grab", "BeFood", "XanhSM"];
  expect(vendors.filter((vendor) => /bg-\w+-600/.test(screen.getByRole("button", { name: vendor }).className))).toEqual([
    name,
  ]);
});

test("the page is the same in both versions of the UI", async () => {
  const pages: string[] = [];
  for (const isV2 of ["true", "false"]) {
    localStorage.setItem(V2_UI_STORAGE_KEY, isV2);
    const { container } = await openOrder({ customer });
    pages.push(container.innerHTML);
    cleanup();
  }
  expect(pages[0]).toContain("Order Details");
  expect(pages[1]).toBe(pages[0]);
});

test("the lines of an order", async () => {
  const plain = { ...dishItem, name: "Oolong", variant: undefined, toppings: [], note: "", image: undefined, price: 0 };
  await openOrder({ items: [...(backend.order?.items as object[]), plain] });
  const lines = [...document.querySelectorAll(".space-y-2 > .rounded-xl")].map(textOf);
  expect(lines).toEqual(["Matcha latte · LargePearlsLess ice90k", "FoamTopping ×220k", "OolongKhông topping0k"]);
  expect(screen.getByAltText("Matcha latte").getAttribute("src")).toBe("/latte.jpg");
});

describe("the bill", () => {
  const promotion = { name: "Autumn", code: "FALL", type: "order_percentage", discountAmount: 12000 };
  const appliedReward = { rewardProgram: { _id: "p1", name: "Tenth order" }, type: "percentage_discount", discountAmount: 18000 };
  const bills = { subtotal: 120000, promotionDiscount: 0, total: 120000, tax: 0, totalWithTax: 120000 };

  test.each<[string, object, string]>([
    ["without a discount", { bills }, "Subtotal120.000 ₫Total120.000 ₫"],
    [
      "with a promotion",
      { bills: { ...bills, promotionDiscount: 12000, total: 108000, totalWithTax: 108000 }, appliedPromotions: [promotion] },
      "Subtotal120.000 ₫Promotion Discount (Autumn)-12.000 ₫Code: FALLTotal108.000 ₫",
    ],
    [
      "with a reward",
      { bills: { ...bills, rewardDiscount: 18000, total: 102000, totalWithTax: 102000 }, appliedReward },
      "Subtotal120.000 ₫Reward Discount (Tenth order)-18.000 ₫Total102.000 ₫",
    ],
    [
      "with a reward that an old order did not take off",
      { bills, appliedReward },
      "Subtotal120.000 ₫Reward Discount (Tenth order)-18.000 ₫Total102.000 ₫",
    ],
    [
      "with a promotion, a reward and tax",
      {
        bills: { subtotal: 120000, promotionDiscount: 12000, rewardDiscount: 18000, total: 90000, tax: 9000, totalWithTax: 99000 },
        appliedPromotions: [{ ...promotion, code: undefined }],
        appliedReward,
      },
      "Subtotal120.000 ₫Promotion Discount (Autumn)-12.000 ₫Reward Discount (Tenth order)-18.000 ₫Tax9.000 ₫Total99.000 ₫",
    ],
    ["that is missing", { bills: undefined }, "Total0 ₫"],
  ])("%s", async (_name, changes, expected) => {
    await openOrder(changes);
    expect(panel("Bill Summary")).toBe(`Bill Summary${expected}`);
  });

  test("lists the applied promotions and the reward", async () => {
    await openOrder({ customer, appliedPromotions: [promotion, { name: "Happy", type: "happy_hour" }], appliedReward });
    expect(panel("Applied Promotions")).toBe(
      "Applied PromotionsAutumn-12.000 ₫Code: FALLType: order percentageHappy-0 ₫Type: happy hour"
    );
    expect(panel("Applied Reward")).toBe("Applied Reward🎫Tenth order-18.000 ₫percentage discount");
  });
});

test("the customer and the member of staff", async () => {
  backend.rewards = {
    rewards: [],
    progress: [{ rewardProgramId: "p1", name: "Tea card", dishCount: 3, dishThreshold: 10, categoryLabels: ["Tea"] }],
  };
  await openOrder({ customer, createdBy: { userName: "minh" } });
  expect(panel("Customer")).toBe('CustomerLLan Tran0900000001"Lanny"Tea3/10');
  expect(panel("Created By")).toBe("Created ByMminhStaff Member");
});

test("panels without content are hidden", async () => {
  await openOrder();
  expect(screen.getAllByRole("heading").map(textOf)).toEqual(["Order Details", "Bill Summary"]);
  expect(screen.queryByText("Apply Reward")).toBeNull();
});

test("the history", async () => {
  const timestamp = "2026-12-25T18:30:00.000Z";
  await openOrder({
    orderHistory: [
      { changeType: "status_changed", description: "Status", changedBy: { userName: "Minh" }, timestamp },
      { description: "Unknown kind", timestamp },
      // What the backend writes today: numbers of lines.
      { changeType: "items_updated", description: "Two lines", details: { previousValue: 1, newValue: 2 }, timestamp },
      {
        changeType: "items_updated",
        description: "Old entry",
        details: {
          added: [{ name: "Oolong", quantity: 1 }],
          updated: [{ name: "Latte", from: 1, to: 2 }],
          removed: [{ name: "Foam", quantity: 3 }],
          totalChange: { from: 10000, to: 20000 },
        },
        timestamp,
      },
      {
        changeType: "items_updated",
        description: "Totals",
        details: { previousValue: { total: 10000 }, newValue: { total: 30000 } },
        timestamp,
      },
      { changeType: "items_updated", description: "No details", timestamp },
    ],
  });
  const heading = screen.getByRole("heading", { name: "Change History" });
  const entries = [...(heading.nextElementSibling?.children ?? [])].map((entry) =>
    [...entry.children].slice(0, -1).map(textOf).concat(textOf(entry.lastElementChild?.firstElementChild))
  );
  expect(entries).toEqual([
    ["Status", "status changed", "by Minh"],
    ["Unknown kind", "System"],
    ["Two linesitems updated", "", "System"],
    [
      "Old entryitems updated",
      "Added:• Oolong ×1Updated:• Latte: 1 → 2Removed:• Foam ×3Total:10.000 ₫ → 20.000 ₫",
      "System",
    ],
    ["Totalsitems updated", "Total:10.000 ₫ → 30.000 ₫", "System"],
    ["No details", "items updated", "System"],
  ]);
});

describe("without an order", () => {
  test("shows a spinner while it loads", async () => {
    answerRequests(({ url }) => (url.startsWith("/api/order") ? new Promise(() => undefined) : []));
    const { container } = await openOrder();
    expect(container.innerHTML).toBe(
      '<div class="fullscreen-loader" role="status" aria-live="polite" aria-label="Loading"><div class="spinner"></div></div>'
    );
  });

  test("shows why it could not be loaded, and leads back to the orders", async () => {
    answerRequests(({ url }) => {
      if (url.startsWith("/api/order")) throw new Error("Order not found!");
      return [];
    });
    const { container } = await openOrder();
    expect(textOf(container)).toBe("Error Loading OrderOrder not found!Back to Orders");
    expect(messages()).toEqual([["error", "Order not found!"]]);
    await click("Back to Orders");
    expect(container.innerHTML).toBe("");
  });

  test("shows nothing when the answer is empty", async () => {
    backend.order = null;
    const { container } = await openOrder();
    expect(container.innerHTML).toBe("");
    expect(messages()).toEqual([]);
  });
});
