// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { getVietnamToday } from "@/shared/lib/date";
import AccountSettings from "./AccountSettings";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";
import type { ApiRequest } from "@/pages/renderPage.testUtils";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

afterEach(cleanup);

const [currentYear, currentMonth] = getVietnamToday().split("-").map(Number);

const salaryData = {
  summary: {
    totalShifts: 12,
    totalHours: 96,
    regularHours: 90,
    extraWorkHours: 6,
    hourlyRate: 25000,
    totalSalary: 2500000,
    regularSalary: 2250000,
    extraWorkPayment: 250000,
    totalTickets: 3,
    totalTicketScore: 9,
  },
  period: { monthName: "December 2026" },
  stores: [{ store: { id: "st1", name: "Hiko District 1" }, summary: { totalShifts: 12, totalHours: 96, totalSalary: 2500000, totalTickets: 3, totalTicketScore: 9 } }],
  shifts: [
    { date: "2026-12-10T00:00:00.000Z", shiftName: "Morning", storeName: "Hiko District 1", color: "#3B82F6", startTime: "07:00", endTime: "15:00", hours: 8 },
  ],
  extraWork: [
    {
      date: "2026-12-12T00:00:00.000Z",
      storeName: "Hiko District 1",
      workType: "overtime",
      durationHours: 2,
      hourlyRate: 25000,
      paymentAmount: 50000,
      isApproved: true,
      isPaid: false,
      description: "Covered a late close",
    },
  ],
};

const ticketData = {
  monthlyScore: 9,
  monthlyCount: 3,
  allTimeScore: 40,
  allTimeCount: 15,
  tickets: [{ _id: "t1", title: "Helped a customer", note: "Great attitude", score: 3, createdAt: "2026-12-12T00:00:00.000Z", store: { name: "Hiko District 1" } }],
};

const profile = { _id: "u1", name: "Lan", email: "lan@hiko.vn", phone: "0900000001", role: "User" };

/** Stands in for the backend, and records what it was asked. */
const startBackend = (overrides: { salary?: unknown; tickets?: unknown } = {}): { requests: ApiRequest[] } => {
  const requests: ApiRequest[] = [];
  answerRequests((request) => {
    requests.push(request);
    if (request.url.startsWith("/api/salary")) return "salary" in overrides ? overrides.salary : salaryData;
    if (request.url.startsWith("/api/ticket/my-tickets")) return "tickets" in overrides ? overrides.tickets : ticketData;
    if (request.url === "/api/user/profile") return profile;
    return {};
  });
  return { requests };
};

const open = async (): Promise<void> => {
  await renderPage(<AccountSettings />);
  await screen.findByText("Monthly Salary");
};

test("requests this month's salary and tickets by default", async () => {
  const { requests } = startBackend();
  await open();
  expect(requests.some((r) => r.url === `/api/salary/${currentYear}/${currentMonth}`)).toBe(true);
  expect(requests.some((r) => r.url === `/api/ticket/my-tickets?month=${currentMonth}&year=${currentYear}`)).toBe(true);
});

test("shows the salary summary, the by-store table, shifts and extra work", async () => {
  startBackend();
  await open();

  expect(screen.getAllByText("12").length).toBeGreaterThan(0); // total shifts, also in the by-store table
  expect(screen.getAllByText("96h").length).toBeGreaterThan(0);
  expect(screen.getByText("25000")).toBeTruthy(); // hourly rate is shown raw, without thousands separators
  expect(screen.getAllByText("2,500,000").length).toBeGreaterThan(0);
  expect(screen.getByText("Regular: 90h")).toBeTruthy();
  expect(screen.getByText(/Extra: \+6h/)).toBeTruthy();

  // By-store table
  expect(screen.getByText("Hiko District 1")).toBeTruthy();

  // Shift details, collapsed by default
  expect(screen.queryByText("Morning")).toBeNull();
  fireEvent.click(screen.getByText("Shift Details"));
  expect(screen.getByText("Morning")).toBeTruthy();
  expect(screen.getByText("8h")).toBeTruthy();

  // Extra work, collapsed by default
  expect(screen.queryByText("Covered a late close")).toBeNull();
  fireEvent.click(screen.getByText("Extra Work Entries"));
  expect(screen.getByText("Covered a late close")).toBeTruthy();
  expect(screen.getByText("Approved")).toBeTruthy();
  expect(screen.getByText("Unpaid")).toBeTruthy();
});

test("changing the month or year re-requests the salary with the new values", async () => {
  const { requests } = startBackend();
  await open();

  const [monthSelect, yearSelect] = screen.getAllByRole<HTMLSelectElement>("combobox");
  fireEvent.change(yearSelect, { target: { value: String(currentYear - 1) } });
  await waitFor(() => expect(requests.some((r) => r.url === `/api/salary/${currentYear - 1}/${currentMonth}`)).toBe(true));

  fireEvent.change(monthSelect, { target: { value: "1" } });
  await waitFor(() => expect(requests.some((r) => r.url === `/api/salary/${currentYear - 1}/1`)).toBe(true));
});

test("says there was no activity when nothing was recorded", async () => {
  startBackend({ salary: { summary: { totalShifts: 0, totalHours: 0, hourlyRate: 0, totalSalary: 0, totalTickets: 0 }, period: { monthName: "December 2026" }, stores: [], shifts: [], extraWork: [] } });
  await open();
  expect(screen.getByText("No activity at any assigned store this month")).toBeTruthy();
});

test("says the salary could not be loaded", async () => {
  startBackend({ salary: null });
  await open();
  expect(screen.getByText("Unable to load salary data")).toBeTruthy();
});

test("shows the ticket summary and the collapsible ticket list", async () => {
  startBackend();
  await open();

  expect(screen.getByText("My Tickets").parentElement).toBeTruthy();
  expect(screen.getAllByText("9").length).toBeGreaterThan(0); // monthly score, also the ticket points card above
  expect(screen.getAllByText("3").length).toBeGreaterThan(0); // monthly tickets count, also the salary tickets card
  expect(screen.getByText("40")).toBeTruthy();
  expect(screen.getByText("15")).toBeTruthy();

  expect(screen.queryByText("Helped a customer")).toBeNull();
  fireEvent.click(screen.getByText("1 ticket this month"));
  expect(screen.getByText("Helped a customer")).toBeTruthy();
  expect(screen.getByText("Great attitude")).toBeTruthy();
  expect(screen.getByText("+3")).toBeTruthy();
});

test("says there are no tickets this month", async () => {
  startBackend({ tickets: { ...ticketData, monthlyCount: 0, tickets: [] } });
  await open();
  expect(screen.getByText("No tickets this month.")).toBeTruthy();
});
