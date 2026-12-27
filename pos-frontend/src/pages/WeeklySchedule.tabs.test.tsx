// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { USER_ROLE } from "@/constants/roles";
import { V2_UI_STORAGE_KEY } from "@/utils/featureFlags";
import { answerRequests, renderPage } from "./renderPage.testUtils";
import type { ApiRequest } from "./renderPage.testUtils";
import WeeklySchedule from "./WeeklySchedule";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
vi.mock("@/components/schedule/AllStoresWeekGrid", () => ({ default: (): null => null }));
vi.mock("@/components/schedule/ByMemberView", () => ({ default: (): JSX.Element => <div>By member view</div> }));
vi.mock("@/components/schedule/MyScheduleView", () => ({ default: (): JSX.Element => <div>My schedule view</div> }));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const store = { _id: "s1", name: "Hiko District 1", code: "H1" };
const template = { _id: "t1", name: "Evening", startTime: "17:00", endTime: "22:00", store: "s1", isActive: true };
const member = { _id: "m1", name: "Lan", isActive: true, role: "User", assignedStores: [{ _id: "s1", isActive: true }] };
const schedule = { _id: "p1", store: "s1", date: "2026-12-23T17:00:00.000Z", shiftTemplate: template, assignedMembers: [{ member: { _id: "m1", name: "Lan" } }] };
const extraWorkEntry = {
  _id: "e1",
  date: "2026-12-10T00:00:00.000Z",
  store: { _id: "s1", name: "Hiko District 1" },
  member: { name: "Lan" },
  durationHours: 2,
  paymentAmount: 50,
  workType: "overtime",
  description: "Covered a shift",
};

const startBackend = (): { requests: ApiRequest[] } => {
  const requests: ApiRequest[] = [];
  answerRequests((request) => {
    requests.push(request);
    if (request.url.includes("/api/shift-template")) return [template];
    if (request.url.includes("/api/schedule/all-members-week")) return [schedule];
    if (request.url === "/api/store") return [store];
    if (request.url === "/api/member") return [member];
    if (request.url === "/api/extra-work" && request.method === "get") return [extraWorkEntry];
    if (request.method === "delete") return {};
    return [];
  });
  return { requests };
};

const openSchedule = async (role: string): Promise<void> => {
  await renderPage(<WeeklySchedule />, { role: role as never, activeStore: { ...store, phone: "", bankName: "", bankAccountNumber: "", bankAccountName: "", bankQrImage: "", role: "Manager" } });
  await waitFor(() => expect(document.querySelector(".fullscreen-loader")).toBeNull());
};

test("an admin sees the by-store and by-member tabs, not my schedule", async () => {
  startBackend();
  await openSchedule(USER_ROLE.ADMIN);
  expect(screen.getByRole("button", { name: /By Store/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: /By Member/ })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /My Schedule/ })).toBeNull();
});

test("a plain user sees the by-store and my schedule tabs, not by member", async () => {
  startBackend();
  await openSchedule(USER_ROLE.USER);
  expect(screen.getByRole("button", { name: /By Store/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: /My Schedule/ })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /By Member/ })).toBeNull();
});

test("switching to the by-member tab shows that view, for an admin", async () => {
  startBackend();
  await openSchedule(USER_ROLE.ADMIN);
  fireEvent.click(screen.getByRole("button", { name: /By Member/ }));
  expect(screen.getByText("By member view")).toBeTruthy();
});

test("switching to my schedule tab shows that view, for a plain user", async () => {
  startBackend();
  await openSchedule(USER_ROLE.USER);
  fireEvent.click(screen.getByRole("button", { name: /My Schedule/ }));
  expect(screen.getByText("My schedule view")).toBeTruthy();
});

test("the view switcher only appears in the v2 UI, on the by-store tab", async () => {
  localStorage.setItem(V2_UI_STORAGE_KEY, "false");
  startBackend();
  await openSchedule(USER_ROLE.ADMIN);
  expect(screen.queryByRole("tablist", { name: "Schedule view mode" })).toBeNull();
  cleanup();

  localStorage.setItem(V2_UI_STORAGE_KEY, "true");
  startBackend();
  await openSchedule(USER_ROLE.ADMIN);
  expect(screen.getByRole("tablist", { name: "Schedule view mode" })).toBeTruthy();
});

test("the calendar view mode shows a month grid instead of the week grid", async () => {
  localStorage.setItem(V2_UI_STORAGE_KEY, "true");
  startBackend();
  await openSchedule(USER_ROLE.ADMIN);
  fireEvent.click(screen.getByRole("tab", { name: "Calendar" }));
  expect(screen.getByText("Tap a day to view shift details.")).toBeTruthy();
});

test("an admin sees extra work entries, with totals, and can filter by store", async () => {
  const { requests } = startBackend();
  await openSchedule(USER_ROLE.ADMIN);
  await screen.findAllByText("Covered a shift");
  expect(screen.getAllByText("2.00h").length).toBeGreaterThan(0);
  expect(screen.getAllByText("$50.00").length).toBeGreaterThan(0);

  fireEvent.change(screen.getByDisplayValue("All Stores"), { target: { value: "s1" } });
  await waitFor(() => expect(requests.some((r) => r.url === "/api/extra-work" && r.params.storeId === "s1")).toBe(true));
});

test("deleting an extra work entry asks for confirmation, then deletes it", async () => {
  const { requests } = startBackend();
  await openSchedule(USER_ROLE.ADMIN);
  await screen.findAllByText("Covered a shift");
  fireEvent.click(screen.getAllByTitle("Delete entry")[0]);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  });
  await waitFor(() => expect(requests.some((r) => r.method === "delete" && r.url === "/api/extra-work/e1")).toBe(true));
});

test("a plain user sees the week summary, not the extra work entries", async () => {
  startBackend();
  await openSchedule(USER_ROLE.USER);
  expect(screen.getByText("Week Summary")).toBeTruthy();
  expect(screen.queryByText("Extra Work Entries")).toBeNull();
});
