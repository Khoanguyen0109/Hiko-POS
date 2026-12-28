// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import ThermalReceiptTemplate from "@/features/orders/print/ThermalReceiptTemplate";
import HomeHeader from "@/features/dashboard/home/HomeHeader";
import AccountSettings from "@/features/account/AccountSettings";
import Categories from "@/features/catalog/categories/Categories";
import OrderDetail from "@/features/orders/detail/OrderDetail";
import RedeemReward from "@/features/rewards/RedeemReward";
import { answerRequests, renderPage } from "./renderPage.testUtils";
import type { ApiRequest } from "./renderPage.testUtils";
import SpendingManager from "@/features/spending/SpendingManager";
import Tickets from "@/features/tickets/Tickets";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
vi.mock("html5-qrcode", () => ({
  Html5Qrcode: class {
    isScanning = false;
    start = (): Promise<void> => Promise.resolve();
    clear = (): void => undefined;
  },
}));

// A JavaScript component, so TypeScript does not see its props.
const Receipt = ThermalReceiptTemplate as ComponentType<{ orderData: object }>;

/** 01:30 on December 26 in Vietnam. */
const INSTANT = "2026-12-25T18:30:00.000Z";
/** The same clock in UTC, to write the expected text in the format of the device. */
const VIETNAM_CLOCK = new Date("2026-12-26T01:30:00.000Z");
const VIETNAM_DATE = VIETNAM_CLOCK.toLocaleDateString(undefined, { timeZone: "UTC" });

const click = async (name: string | RegExp): Promise<void> => {
  const [button] = await screen.findAllByRole("button", { name });
  await act(async () => {
    fireEvent.click(button);
  });
};

const answers: Record<string, unknown> = {
  "/api/category": [{ _id: "c1", name: "Tea", color: "#fff", isActive: true, createdAt: INSTANT }],
  "/api/order/o1": {
    _id: "o1",
    orderStatus: "progress",
    items: [],
    bills: { total: 0, totalWithTax: 0 },
    createdAt: INSTANT,
    orderHistory: [{ changeType: "status_changed", description: "Started", timestamp: INSTANT }],
  },
  "/api/voucher/validate/HIKO": {
    valid: true,
    status: "active",
    rewardLabel: "Free tea",
    rewardType: "free_product",
    voucherCode: "HIKO",
    expiresAt: INSTANT,
  },
};

const answer = ({ url }: ApiRequest): unknown => {
  if (url.startsWith("/api/ticket")) {
    const tickets = [{ _id: "t1", title: "Kind", score: 1, member: { name: "Minh" }, createdAt: INSTANT }];
    return url.includes("my-tickets") ? { tickets, monthlyScore: 1, monthlyCount: 1, allTimeCount: 1 } : tickets;
  }
  if (url.startsWith("/api/salary")) return null;
  if (url.startsWith("/api/spending/categor")) return [{ _id: "s1", name: "Rent", isActive: true, createdAt: INSTANT }];
  if (url === "/api/spending") {
    const spending = { title: "Milk", amount: 1, paymentStatus: "paid" };
    return [
      { ...spending, _id: "p1", paymentDate: INSTANT },
      // A day without a time, as the form saves it.
      { ...spending, _id: "p2", paymentDate: "2026-12-26T00:00:00.000Z" },
    ];
  }
  return answers[url];
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe.each(["America/Los_Angeles", "Asia/Ho_Chi_Minh", "Pacific/Kiritimati"])("on a device set to %s", (timezone) => {
  beforeEach(() => {
    vi.stubEnv("TZ", timezone);
    answerRequests(answer);
  });

  test("tickets", async () => {
    await renderPage(<Tickets />);
    await click("Tickets");
    expect(await screen.findByText(`Minh · ${VIETNAM_DATE}`)).toBeTruthy();
  });

  test("own tickets", async () => {
    await renderPage(<AccountSettings />);
    await click(/1 ticket this month/);
    expect(await screen.findByText(VIETNAM_DATE)).toBeTruthy();
  });

  test("dish categories", async () => {
    await renderPage(<Categories />);
    expect(await screen.findByText(`Created: ${VIETNAM_DATE}`)).toBeTruthy();
  });

  test("expenses, also those with only a day, and their categories", async () => {
    await renderPage(<SpendingManager />);
    // Each of the two expenses is in the table and in the cards.
    expect(await screen.findAllByText(VIETNAM_DATE)).toHaveLength(4);
    fireEvent.click(screen.getByRole("tab", { name: "Categories" }));
    expect(await screen.findByText(`Created ${VIETNAM_DATE}`)).toBeTruthy();
  });

  test("the end of a voucher", async () => {
    await renderPage(<RedeemReward />);
    fireEvent.change(screen.getByPlaceholderText("QR token or voucher code"), { target: { value: "HIKO" } });
    await click("Look up");
    expect(await screen.findByText(VIETNAM_DATE)).toBeTruthy();
  });

  test("the history of an order", async () => {
    await renderPage(<OrderDetail />, { path: "/orders/:orderId", address: "/orders/o1" });
    const expected = VIETNAM_CLOCK.toLocaleString(undefined, { dateStyle: "short", timeStyle: "short", timeZone: "UTC" });
    expect(await screen.findByText((text) => text === expected.replace(/\s/g, " "))).toBeTruthy();
  });

  // Late on December 31 or early on January 1 in Vietnam, while it is another day elsewhere.
  describe.each([
    ["2026-12-31T12:00:00.000Z", "December", "2026"],
    ["2026-12-31T18:30:00.000Z", "January", "2027"],
  ])("at %s", (now, month, year) => {
    const chosen = (): (string | undefined)[] =>
      screen.getAllByRole<HTMLSelectElement>("combobox").map((select) => select.selectedOptions[0]?.text);

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(now));
    });

    test("the tickets are those of this month", async () => {
      await renderPage(<Tickets />);
      expect(chosen()).toEqual([month, year]);
      expect(screen.getAllByRole("option", { name: /^20/ }).map(({ textContent }) => Number(textContent))).toEqual(
        [0, 1, 2].map((ago) => Number(year) - ago)
      );
    });

    test("the salary and the own tickets are those of this month", async () => {
      await renderPage(<AccountSettings />);
      await screen.findByText(/1 ticket this month/);
      expect(chosen()).toEqual([month, year, month, year]);
    });
  });

  test("the greeting", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-26T05:30:00.000Z"));
    await renderPage(<HomeHeader />);
    expect(screen.getByText("Good afternoon")).toBeTruthy();
  });

  test("the receipt", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(INSTANT));
    render(<Receipt orderData={{ orderId: 1, items: [] }} />);
    const expected = VIETNAM_CLOCK.toLocaleString(undefined, { timeZone: "UTC" });
    expect(screen.getByText("Time:").nextElementSibling?.textContent).toBe(expected);
  });
});
