// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { getDateRangeByPeriod, getVietnamToday } from "@/shared/lib/date";
import { formatVND } from "@/shared/lib/money";
import { V2_UI_STORAGE_KEY } from "@/utils/featureFlags";
import Home from "./Home";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";
import type { ApiRequest } from "@/pages/renderPage.testUtils";

vi.mock("@/features/dashboard/home/RecentOrders", () => ({ default: (): JSX.Element => <div>Recent orders</div> }));
vi.mock("@/features/dashboard/home/HomeHeader", () => ({ default: (): JSX.Element => <div>Home header</div> }));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const today = getVietnamToday();
const yesterday = getDateRangeByPeriod("yesterday").start;

/** The value shown by a `MiniCard` of the given title: the title's sibling box holds the big number. */
const miniCardValue = (title: string): string | null | undefined =>
  screen.getByText(title).parentElement?.nextElementSibling?.querySelector("h1")?.textContent;

/** The day-over-day change badge of a `MiniCard`, such as "50.0%", or null without one. */
const miniCardChange = (title: string): string | null | undefined =>
  screen.getByText(title).parentElement?.nextElementSibling?.querySelector("p")?.textContent;

/** The earnings of a vendor card, found by its unique description line right after the amount. */
const vendorEarnings = (description: string): string | null | undefined =>
  screen.getByText(description).previousElementSibling?.textContent;

/** The value of a labelled line in the discount summary, such as "Promotions". */
const discountValue = (label: string): string | null | undefined =>
  screen.getByText(label).nextElementSibling?.textContent;

/** Waits for the earnings card to show a number, past the "Loading..." placeholder. */
const waitForLoaded = async (): Promise<void> => {
  await screen.findByText("Total Earnings");
  await waitFor(() => expect(miniCardValue("Total Earnings")).not.toBe("Loading..."));
};

const order = (overrides: object = {}): object => ({
  _id: "o1",
  orderStatus: "completed",
  paymentMethod: "Cash",
  thirdPartyVendor: "None",
  items: [{ quantity: 2 }],
  bills: { totalWithTax: 100_000 },
  ...overrides,
});

const startBackend = (
  todayOrders: object[],
  yesterdayOrders: object[] = [],
  lowStockItems: object[] = []
): { requests: ApiRequest[] } => {
  const requests: ApiRequest[] = [];
  answerRequests((request) => {
    requests.push(request);
    if (request.url === "/api/order") {
      if (request.params.startDate === today) return todayOrders;
      if (request.params.startDate === yesterday) return yesterdayOrders;
      return [];
    }
    if (request.url === "/api/storage/item/low-stock") return lowStockItems;
    return [];
  });
  return { requests };
};

describe("requests", () => {
  test("loads today's orders, yesterday's orders, and low-stock items", async () => {
    const { requests } = startBackend([order()]);
    await renderPage(<Home />);
    await waitForLoaded();
    expect(miniCardValue("Total Earnings")).toBe(formatVND(100_000));
    const orderRequests = requests.filter((request) => request.url === "/api/order");
    expect(orderRequests.map((request) => request.params.startDate).sort()).toEqual([today, yesterday].sort());
    expect(requests.some((request) => request.url === "/api/storage/item/low-stock")).toBe(true);
  });
});

describe("today's stats", () => {
  test("adds up earnings, orders, dishes and payment methods from completed orders only", async () => {
    startBackend([
      order({ _id: "o1", bills: { totalWithTax: 100_000 }, items: [{ quantity: 2 }] }),
      order({ _id: "o2", paymentMethod: "Banking", bills: { totalWithTax: 50_000 }, items: [{ quantity: 1 }] }),
      order({ _id: "o3", orderStatus: "progress", bills: { totalWithTax: 20_000 }, items: [{ quantity: 5 }] }),
    ]);
    await renderPage(<Home />);
    await waitForLoaded();
    expect(miniCardValue("Total Earnings")).toBe(formatVND(150_000));
    expect(miniCardValue("Total Orders")).toBe("3");
    expect(miniCardValue("In Progress")).toBe(formatVND(20_000));
    // Dishes ordered counts every non-cancelled order, including in-progress ones: 2 + 1 + 5.
    expect(miniCardValue("Dishes Ordered")).toBe("8");
    expect(miniCardValue("Total Cash")).toBe(formatVND(100_000));
    expect(miniCardValue("Total Banking")).toBe(formatVND(50_000));
  });

  test("only counts banking as direct when it has no third-party vendor", async () => {
    startBackend([order({ paymentMethod: "Banking", thirdPartyVendor: "Shopee", bills: { totalWithTax: 50_000 } })]);
    await renderPage(<Home />);
    await waitForLoaded();
    expect(miniCardValue("Total Banking")).toBe(formatVND(0));
  });

  test("breaks earnings down by delivery vendor", async () => {
    startBackend([
      order({ _id: "o1", thirdPartyVendor: "Shopee", bills: { totalWithTax: 30_000 } }),
      order({ _id: "o2", thirdPartyVendor: "Grab", bills: { totalWithTax: 20_000 } }),
    ]);
    await renderPage(<Home />);
    await waitForLoaded();
    expect(vendorEarnings("Shopee Food delivery")).toBe(formatVND(30_000));
    expect(vendorEarnings("Grab Food delivery")).toBe(formatVND(20_000));
    expect(vendorEarnings("Restaurant orders")).toBe(formatVND(0));
  });

  test("sums promotion and reward discounts of active orders, cancelled orders excluded", async () => {
    startBackend([
      order({ _id: "o1", bills: { totalWithTax: 100_000, promotionDiscount: 5_000, rewardDiscount: 2_000 } }),
      order({ _id: "o2", orderStatus: "cancelled", bills: { totalWithTax: 0, promotionDiscount: 9_000 } }),
    ]);
    await renderPage(<Home />);
    await waitForLoaded();
    expect(screen.getByText("1 order")).toBeTruthy();
    expect(discountValue("Promotions")).toBe(formatVND(5_000));
    expect(discountValue("Rewards")).toBe(formatVND(2_000));
    expect(discountValue("Total given")).toBe(formatVND(7_000));
    expect(miniCardValue("Total Discount")).toBe(formatVND(7_000));
  });
});

describe("the day-over-day change", () => {
  test("shows the percent change against yesterday once both days have loaded", async () => {
    startBackend([order({ bills: { totalWithTax: 150_000 } })], [order({ bills: { totalWithTax: 100_000 } })]);
    await renderPage(<Home />);
    await waitForLoaded();
    await waitFor(() => expect(miniCardChange("Total Earnings")).toContain("50.0%"));
  });

  test("shows no change badge when yesterday's request fails", async () => {
    answerRequests((request) => {
      if (request.url === "/api/order" && request.params.startDate === yesterday) {
        throw new Error("boom");
      }
      if (request.url === "/api/order") return [order({ bills: { totalWithTax: 150_000 } })];
      return [];
    });
    await renderPage(<Home />);
    await waitForLoaded();
    expect(miniCardValue("Total Earnings")).toBe(formatVND(150_000));
    expect(miniCardChange("Total Earnings")).toBeUndefined();
  });
});

describe("the low stock alert", () => {
  const item = (overrides: object): object => ({
    _id: "i1",
    name: "Matcha powder",
    currentStock: 2,
    minStock: 10,
    unit: "kg",
    ...overrides,
  });

  test("sorts items by how far below minimum stock they are, lowest ratio first", async () => {
    startBackend(
      [],
      [],
      [item({ _id: "i1", name: "Oat milk", currentStock: 8, minStock: 10 }), item({ _id: "i2", name: "Matcha powder", currentStock: 1, minStock: 10 })]
    );
    await renderPage(<Home />);
    const names = (await screen.findAllByText(/Oat milk|Matcha powder/)).map((node) => node.textContent);
    expect(names).toEqual(["Matcha powder", "Oat milk"]);
  });

  test("flags an item at zero stock as out", async () => {
    startBackend([], [], [item({ currentStock: 0 })]);
    await renderPage(<Home />);
    await screen.findByText("Matcha powder");
    expect(screen.getByText("Out")).toBeTruthy();
  });

  test("does not show the alert section when nothing is low", async () => {
    startBackend([], [], []);
    await renderPage(<Home />);
    await screen.findByText("Recent orders");
    expect(screen.queryByText("Low Stock Alert")).toBeNull();
  });

  describe("clicking the alert card", () => {
    test("navigates to storage in the V2 UI", async () => {
      localStorage.setItem(V2_UI_STORAGE_KEY, "true");
      startBackend([], [], [item({})]);
      await renderPage(<Home />);
      const card = (await screen.findByText("Low Stock Alert")).closest('[role="button"]');
      expect(card).toBeTruthy();
      fireEvent.click(card as HTMLElement);
      // The page unmounts once the router navigates away to the (unmatched) storage route.
      expect(screen.queryByText("Low Stock Alert")).toBeNull();
    });

    test("is not clickable in the non-V2 UI", async () => {
      localStorage.setItem(V2_UI_STORAGE_KEY, "false");
      startBackend([], [], [item({})]);
      await renderPage(<Home />);
      const heading = await screen.findByText("Low Stock Alert");
      expect(heading.closest('[role="button"]')).toBeNull();
    });
  });
});
