// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import store from "@/redux/store";
import AllStoresWeekGrid from "./AllStoresWeekGrid";

const stores = [
  { _id: "s1", name: "Riverside", code: "RIV" },
  { _id: "s2", name: "Old Town", code: "OLD" },
  { _id: "s3", name: "Airport", code: "AIR" },
];
const morning = { _id: "t1", name: "Morning", shortName: "MOR", startTime: "07:00", endTime: "12:00", durationHours: 5 };
const evening = { _id: "t2", name: "Evening", shortName: "EVE", startTime: "17:00", endTime: "22:00", durationHours: 5 };
const closing = { _id: "t3", name: "Closing", shortName: "CLO", startTime: "20:00", endTime: "23:00", durationHours: 3 };
const shiftTemplates = [
  { ...evening, store: "s1" },
  { ...morning, store: { _id: "s1" } },
  { ...closing, store: "s2" },
];
const weekDates = ["2026-12-22", "2026-12-23", "2026-12-24"];
const lan = { member: { _id: "m1", name: "Lan" } };
const minh = { member: "m2" };
const schedules = [
  // 00:00 on December 23 in Vietnam, which is still December 22 in New York.
  { _id: "a", store: "s1", date: "2026-12-22T17:00:00.000Z", shiftTemplate: evening, assignedMembers: [lan, minh] },
  { _id: "b", store: { _id: "s1" }, date: "2026-12-23T17:00:00.000Z", shiftTemplate: morning, assignedMembers: [lan] },
  { _id: "c", store: "s1", date: "2026-12-23T17:00:00.000Z", shiftTemplate: evening, assignedMembers: [] },
];
const members = [{ _id: "m2", name: "Minh" }];

const onCellClick = vi.fn();

const renderGrid = (props: Partial<ComponentProps<typeof AllStoresWeekGrid>> = {}): void => {
  render(
    <Provider store={store}>
      <AllStoresWeekGrid
        stores={stores}
        schedules={schedules}
        shiftTemplates={shiftTemplates}
        members={members}
        weekDates={weekDates}
        activeStoreId="s1"
        onCellClick={onCellClick}
        {...props}
      />
    </Provider>
  );
};

const storeHeader = (name: string): HTMLElement => {
  const header = screen.getByRole("heading", { name }).closest("button");
  if (!header) throw new Error(`No header for ${name}`);
  return header;
};
const storeNames = (): (string | null)[] => screen.getAllByRole("heading").map((heading) => heading.textContent);

/** The cells of a shift, one per day. */
const cells = (shift: string): HTMLButtonElement[] => {
  const row = screen.getByText(shift).closest("tr");
  if (!row) throw new Error(`No row for ${shift}`);
  return within(row).getAllByRole<HTMLButtonElement>("button");
};

beforeEach(() => {
  vi.stubEnv("TZ", "America/New_York");
  vi.useFakeTimers({ toFake: ["Date"] });
  // 13:00 on December 23 in Vietnam.
  vi.setSystemTime(new Date("2026-12-23T06:00:00.000Z"));
  onCellClick.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

test("shows the active store first and the others by name", () => {
  renderGrid();
  expect(storeNames()).toEqual(["Riverside", "Airport", "Old Town"]);
  expect(within(storeHeader("Riverside")).getByText("Current")).toBeTruthy();
  expect(within(storeHeader("Airport")).queryByText("Current")).toBeNull();
});

test("sorts the shifts of a store by their start", () => {
  renderGrid();
  const [table] = screen.getAllByRole("table");
  const shifts = within(table).getAllByRole("row").slice(1);
  expect(shifts.map((row) => within(row).getAllByRole("cell")[0].textContent)).toEqual([
    "Morning07:00 - 12:005h",
    "Evening17:00 - 22:005h",
  ]);
});

test("puts a schedule in the column of its day in Vietnam", () => {
  renderGrid();
  const [table] = screen.getAllByRole("table");
  const days = within(table).getAllByRole("columnheader");
  expect(days.map((day) => day.textContent)).toEqual(["Shift", "TueDec 22", "WedDec 23", "ThuDec 24"]);

  expect(cells("Evening").map((cell) => /Lan|Minh/.test(cell.textContent ?? ""))).toEqual([false, true, false]);
  expect(within(cells("Evening")[1]).getByText("Minh")).toBeTruthy();
  expect(cells("Morning").map((cell) => cell.textContent?.includes("Lan"))).toEqual([false, false, true]);
});

test("counts the assigned shifts, the different staff and the hours", () => {
  renderGrid();
  // Two shifts of 5 hours: one with two people, one with one of them.
  expect(storeHeader("Riverside").textContent).toContain("2assigned2staff15hhours");
  expect(storeHeader("Airport").textContent).toContain("0assigned0staff0hhours");
  expect(screen.getByTitle("Go to Riverside").textContent).toBe("Riverside(2)");
  expect(screen.getByTitle("Go to Airport").textContent).toBe("Airport");
});

test("a click on a cell gives its store, day and shift", () => {
  renderGrid();
  fireEvent.click(cells("Closing")[2]);
  expect(onCellClick).toHaveBeenCalledExactlyOnceWith(
    stores[1],
    "2026-12-24",
    expect.objectContaining({ _id: "t3" })
  );
});

test("a shift that has ended cannot be changed", () => {
  renderGrid();
  // The morning shift of today ended at 12:00, one hour ago; the evening shift is still to come.
  expect(cells("Morning").map((cell) => cell.title)).toEqual([
    "Shift ended",
    "Shift ended",
    "Click to assign members",
  ]);
  expect(cells("Evening").map((cell) => cell.disabled)).toEqual([true, false, false]);
  fireEvent.click(cells("Morning")[1]);
  expect(onCellClick).not.toHaveBeenCalled();
});

test("nothing can be changed in read-only mode", () => {
  renderGrid({ readOnly: true });
  expect(cells("Closing").map((cell) => [cell.disabled, cell.title])).toEqual([
    [true, "View only"],
    [true, "View only"],
    [true, "View only"],
  ]);
});

test("collapses one store or all, and jumping to a store expands it", () => {
  const scrollIntoView = vi.fn();
  // jsdom does not have this function.
  HTMLElement.prototype.scrollIntoView = scrollIntoView;
  renderGrid();

  fireEvent.click(storeHeader("Riverside"));
  expect(screen.queryByText("Morning")).toBeNull();
  expect(screen.getByText("Closing")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Collapse all" }));
  expect(screen.queryAllByRole("table")).toHaveLength(0);

  fireEvent.click(screen.getByTitle("Go to Riverside"));
  expect(screen.getByText("Morning")).toBeTruthy();
  expect(screen.queryByText("Closing")).toBeNull();
  expect(scrollIntoView).toHaveBeenCalledOnce();

  fireEvent.click(screen.getByRole("button", { name: "Collapse all" }));
  fireEvent.click(screen.getByRole("button", { name: "Expand all" }));
  expect(screen.getAllByRole("table")).toHaveLength(2);
});

test("scrolls all tables together", () => {
  renderGrid();
  const [first, second] = screen.getAllByRole("table").map((table) => table.parentElement as HTMLElement);
  first.scrollLeft = 120;
  fireEvent.scroll(first);
  expect(second.scrollLeft).toBe(120);
});

test("says when a store has no shift templates, and when there are no stores", () => {
  renderGrid();
  expect(screen.getAllByText(/^No shift templates for this store\./)).toHaveLength(1);
  cleanup();

  renderGrid({ stores: [] });
  expect(screen.getByText("No Stores Found")).toBeTruthy();
});
