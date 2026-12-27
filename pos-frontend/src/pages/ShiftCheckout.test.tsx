// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { STORE_ROLE, USER_ROLE } from "@/constants/roles";
import type { StoreRole } from "@/constants/roles";
import { formatVND } from "@/shared/lib/money";
import type { SessionStore } from "@/types/store";
import ShiftCheckout from "./ShiftCheckout";
import { answerRequests, renderPage } from "./renderPage.testUtils";
import type { ApiRequest } from "./renderPage.testUtils";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
vi.mock("@/components/shiftcheckout/ShiftCheckoutModal", () => ({
  default: ({ isOpen, scheduleId, memberId }: { isOpen: boolean; scheduleId?: string | null; memberId?: string | null }): JSX.Element | null =>
    isOpen ? <div>Checkout modal: {scheduleId ?? "none"} / {memberId ?? "none"}</div> : null,
}));
vi.mock("@/components/shiftcheckout/ShiftCheckInModal", () => ({
  default: ({ isOpen, scheduleId }: { isOpen: boolean; scheduleId?: string | null }): JSX.Element | null =>
    isOpen ? <div>Check-in modal: {scheduleId ?? "none"}</div> : null,
}));

afterEach(cleanup);

const store = { _id: "s1", name: "Hiko District 1", code: "H1" };
const activeStore = (role: StoreRole): SessionStore => ({
  ...store,
  phone: "",
  bankName: "",
  bankAccountNumber: "",
  bankAccountName: "",
  bankQrImage: "",
  role,
});

const template = (name: string, startTime: string, endTime: string): object => ({
  _id: `tpl-${name}`,
  name,
  startTime,
  endTime,
});

const myShiftRow = (overrides: object = {}): object => ({
  schedule: { _id: "sch1", shiftTemplate: template("Morning", "07:00", "12:00") },
  member: { _id: "m1", name: "Lan" },
  checkInStatus: "not_checked_in",
  checkoutStatus: "pending",
  checkIn: null,
  checkout: null,
  isOwnShift: true,
  ...overrides,
});

const dayCheckout = (overrides: object = {}): object => ({
  _id: "c1",
  member: { _id: "m1", name: "Lan" },
  schedule: "sch1",
  shiftTemplate: template("Morning", "07:00", "12:00"),
  expectedCash: 100_000,
  expectedBanking: 50_000,
  countedCash: 100_000,
  countedBanking: 50_000,
  cashDifference: 0,
  bankingDifference: 0,
  status: "balanced",
  orderCount: 3,
  ...overrides,
});

describe("requests per tab", () => {
  test("loads my shifts for today on the all-shifts tab", async () => {
    const seen: ApiRequest[] = [];
    answerRequests((request) => {
      seen.push(request);
      return request.url === "/api/shift-checkout/my-today" ? [myShiftRow()] : [];
    });
    await renderPage(<ShiftCheckout />, { role: USER_ROLE.USER, activeStore: activeStore(STORE_ROLE.STAFF) });
    await screen.findByText("Lan");
    const myTodayRequest = seen.find((request) => request.url === "/api/shift-checkout/my-today");
    expect(myTodayRequest?.params).toMatchObject({ date: expect.any(String) });
  });

  test("a manager also sees the day overview tab, and it requests the day's checkouts", async () => {
    const seen: ApiRequest[] = [];
    answerRequests((request) => {
      seen.push(request);
      if (request.url === "/api/shift-checkout/my-today") return [];
      if (request.url.startsWith("/api/shift-checkout/day/")) return [dayCheckout()];
      return [];
    });
    await renderPage(<ShiftCheckout />, { role: USER_ROLE.USER, activeStore: activeStore(STORE_ROLE.MANAGER) });
    fireEvent.click(await screen.findByRole("tab", { name: /day overview/i }));
    await screen.findByText("Lan");
    expect(seen.some((request) => request.url.startsWith("/api/shift-checkout/day/"))).toBe(true);
  });

  test("staff do not see the day overview tab", async () => {
    answerRequests(() => []);
    await renderPage(<ShiftCheckout />, { role: USER_ROLE.USER, activeStore: activeStore(STORE_ROLE.STAFF) });
    await screen.findByRole("tab", { name: /all shifts/i });
    expect(screen.queryByRole("tab", { name: /day overview/i })).toBeNull();
  });

  test("an admin sees the day overview tab even without a store role", async () => {
    answerRequests(() => []);
    await renderPage(<ShiftCheckout />, { role: USER_ROLE.ADMIN });
    await screen.findByRole("tab", { name: /day overview/i });
  });
});

describe("sorting", () => {
  test("sorts my shifts by shift start time, earliest first", async () => {
    answerRequests((request) =>
      request.url === "/api/shift-checkout/my-today"
        ? [
            myShiftRow({
              schedule: { _id: "sch2", shiftTemplate: template("Evening", "17:00", "22:00") },
              member: { _id: "m2", name: "Minh" },
            }),
            myShiftRow(),
          ]
        : []
    );
    await renderPage(<ShiftCheckout />, { role: USER_ROLE.USER, activeStore: activeStore(STORE_ROLE.STAFF) });
    const names = (await screen.findAllByText(/Lan|Minh/)).map((node) => node.textContent);
    expect(names).toEqual(["Lan", "Minh"]);
  });

  test("sorts day checkouts by shift start time, then by member name", async () => {
    answerRequests((request) => {
      if (request.url.startsWith("/api/shift-checkout/day/")) {
        return [
          dayCheckout({
            _id: "c2",
            member: { _id: "m2", name: "An" },
            shiftTemplate: template("Evening", "17:00", "22:00"),
          }),
          dayCheckout({ _id: "c3", member: { _id: "m3", name: "Minh" } }),
          dayCheckout({ _id: "c1", member: { _id: "m1", name: "Lan" } }),
        ];
      }
      return [];
    });
    await renderPage(<ShiftCheckout />, { role: USER_ROLE.ADMIN });
    fireEvent.click(await screen.findByRole("tab", { name: /day overview/i }));
    const rows = await screen.findAllByRole("row");
    const bodyRows = rows.slice(1);
    expect(bodyRows.map((row) => row.textContent)).toEqual([
      expect.stringContaining("Lan"),
      expect.stringContaining("Minh"),
      expect.stringContaining("An"),
    ]);
  });
});

describe("the day summary strip", () => {
  test("adds up the total bill, and counts balanced and mismatched checkouts", async () => {
    answerRequests((request) =>
      request.url.startsWith("/api/shift-checkout/day/")
        ? [
            dayCheckout({ _id: "c1", expectedCash: 100_000, expectedBanking: 0 }),
            dayCheckout({ _id: "c2", member: { _id: "m2", name: "Minh" }, status: "mismatch", cashDifference: 5_000, expectedCash: 50_000, expectedBanking: 0 }),
          ]
        : []
    );
    await renderPage(<ShiftCheckout />, { role: USER_ROLE.ADMIN });
    fireEvent.click(await screen.findByRole("tab", { name: /day overview/i }));
    await screen.findByText("Lan");
    expect(screen.getByText("Checkouts").parentElement?.textContent).toContain("2");
    expect(screen.getAllByText("Total bill")[0].parentElement?.textContent).toContain(formatVND(150_000));
    expect(screen.getAllByText("Balanced")[0].parentElement?.textContent).toContain("1");
    expect(screen.getAllByText("Mismatch")[0].parentElement?.textContent).toContain("1");
  });
});

describe("cash and banking differences", () => {
  test("shows Match when counted equals expected", async () => {
    answerRequests((request) => (request.url.startsWith("/api/shift-checkout/day/") ? [dayCheckout()] : []));
    await renderPage(<ShiftCheckout />, { role: USER_ROLE.ADMIN });
    fireEvent.click(await screen.findByRole("tab", { name: /day overview/i }));
    const row = (await screen.findByText("Lan")).closest("tr") as HTMLElement;
    expect(row.textContent).toContain("Match");
  });

  test("shows the amount of the difference when it does not match", async () => {
    answerRequests((request) =>
      request.url.startsWith("/api/shift-checkout/day/")
        ? [dayCheckout({ cashDifference: -5_000, status: "mismatch" })]
        : []
    );
    await renderPage(<ShiftCheckout />, { role: USER_ROLE.ADMIN });
    fireEvent.click(await screen.findByRole("tab", { name: /day overview/i }));
    const row = (await screen.findByText("Lan")).closest("tr") as HTMLElement;
    expect(row.textContent).toContain(formatVND(-5_000));
  });
});

describe("opening the modals", () => {
  test("view/edit on a day row opens the checkout modal for that schedule and member", async () => {
    answerRequests((request) => (request.url.startsWith("/api/shift-checkout/day/") ? [dayCheckout()] : []));
    await renderPage(<ShiftCheckout />, { role: USER_ROLE.ADMIN });
    fireEvent.click(await screen.findByRole("tab", { name: /day overview/i }));
    fireEvent.click(await screen.findByRole("button", { name: /view or edit checkout/i }));
    await screen.findByText("Checkout modal: sch1 / m1");
  });

  test("checking in from the all-shifts tab opens the check-in modal for that schedule", async () => {
    answerRequests((request) =>
      request.url === "/api/shift-checkout/my-today" ? [myShiftRow({ checkInStatus: "not_checked_in" })] : []
    );
    await renderPage(<ShiftCheckout />, { role: USER_ROLE.USER, activeStore: activeStore(STORE_ROLE.STAFF) });
    await screen.findByText("Lan");
    fireEvent.click(screen.getByRole("button", { name: /check in/i }));
    await screen.findByText("Check-in modal: sch1");
  });
});

describe("deleting a day checkout", () => {
  test("asks for confirmation, then deletes it", async () => {
    const seen: ApiRequest[] = [];
    answerRequests((request) => {
      seen.push(request);
      if (request.url.startsWith("/api/shift-checkout/day/")) return [dayCheckout()];
      return {};
    });
    await renderPage(<ShiftCheckout />, { role: USER_ROLE.ADMIN });
    fireEvent.click(await screen.findByRole("tab", { name: /day overview/i }));
    fireEvent.click(await screen.findByRole("button", { name: /delete checkout/i }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() =>
      expect(seen.some((request) => request.method === "delete" && request.url === "/api/shift-checkout/c1")).toBe(
        true
      )
    );
  });
});
