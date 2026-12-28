// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { BoundFunctions, queries } from "@testing-library/react";
import { createElement } from "react";
import type { ComponentType } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getVietnamToday, getWeekInfo } from "@/shared/lib/date";
import { activeStore, click, field, submit, type } from "./editedRecord.testUtils";
import PromotionManager from "@/features/promotions/PromotionManager";
import { answerRequests, refetchAll, renderPage } from "./renderPage.testUtils";
import type { ApiRequest } from "./renderPage.testUtils";
import Storage from "@/features/storage/Storage";
import StorageOverview from "@/features/storage/StorageOverview";
import WeeklySchedule from "@/features/schedule/WeeklySchedule";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

/** The data per address, and the saves. */
let data: Record<string, unknown> = {};
let saved: ApiRequest[] = [];

const show = async (Page: ComponentType): Promise<void> => {
  await renderPage(createElement(Page), { activeStore });
};
const dialog = (): BoundFunctions<typeof queries> => within(screen.getByRole("dialog"));

beforeEach(() => {
  data = {};
  saved = [];
  answerRequests((request) => {
    if (request.method === "get") return data[request.url];
    saved.push(request);
    return {};
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("an open export takes over what changed on the server and keeps what was typed", async () => {
  const milk = { _id: "i1", name: "Milk", code: "MLK", unit: "kg", currentStock: 50, isActive: true };
  const record = {
    _id: "r1",
    storageItemId: milk,
    quantity: 2,
    unit: "kg",
    reason: "production",
    status: "completed",
    exportDate: "2026-12-25T03:00:00.000Z",
  };
  data = { "/api/storage/item": [milk], "/api/storage/export": [record] };
  await show(Storage);
  await click(await screen.findByRole("tab", { name: "Exports" }));
  await click(await screen.findByRole("button", { name: "Edit" }));
  type(/^Export date/, "2026-12-20");
  data["/api/storage/export"] = [{ ...record, quantity: 7 }];
  await refetchAll();
  await waitFor(() => expect(field(/^Quantity/).value).toBe("7"));
  expect(field(/^Export date/).value).toBe("2026-12-20");
});

test("the open limits of an item in one store take over the server's and keep what was typed", async () => {
  const withLimits = (minStock: number, maxStock: number): unknown => ({
    stores: [{ _id: "s1", name: "Hiko", code: "HK1" }],
    items: [
      {
        name: "Milk",
        code: "MLK",
        category: "",
        unit: "kg",
        totalStock: 5,
        stores: { s1: { itemId: "i1", currentStock: 5, minStock, maxStock, unit: "kg", isActive: true } },
      },
    ],
  });
  data = { "/api/storage/overview": withLimits(1, 10) };
  await show(StorageOverview);
  const row = (await screen.findByText("Milk")).closest("tr");
  if (!row) throw new Error("No row of the item");
  await click(within(row).getAllByRole("button")[0]);
  type(/^Min stock/, "3");
  data["/api/storage/overview"] = withLimits(2, 20);
  await refetchAll();
  await waitFor(() => expect(field(/^Max stock/).value).toBe("20"));
  expect(field(/^Min stock/).value).toBe("3");
});

test("an open shift takes over members from the server until someone changes them", async () => {
  vi.useFakeTimers({ now: new Date("2026-12-23T01:00:00.000Z"), toFake: ["Date"] });
  const { year, week } = getWeekInfo(getVietnamToday());
  const url = `/api/schedule/week/${year}/${week}/all-members`;
  const template = { _id: "t1", name: "Evening", startTime: "17:00", endTime: "22:00", store: "s1", isActive: true };
  const shift = (...ids: string[]): unknown[] => [
    {
      _id: "p1",
      store: "s1",
      date: "2026-12-23T17:00:00.000Z",
      shiftTemplate: template,
      assignedMembers: ids.map((_id) => ({ member: { _id, name: _id }, status: "scheduled" })),
    },
  ];
  const people = ["Lan", "Minh", "Vy"].map((name) => ({ _id: name, name, isActive: true, assignedStores: [] }));
  answerRequests((request) => {
    if (request.method !== "get") {
      saved.push(request);
      return [];
    }
    if (request.url.includes("/api/schedule/")) return data[url];
    if (request.url.includes("/api/shift-template")) return [template];
    if (request.url.includes("/api/store")) return [{ ...activeStore, isActive: true }];
    return request.url.includes("/api/member") ? people : [];
  });
  data[url] = shift("Lan");
  await show(WeeklySchedule);
  const cells = (await screen.findAllByTitle("Click to assign members")).filter(({ textContent }) =>
    textContent?.includes("Lan")
  );
  await click(cells[0]);
  await dialog().findByText("1 member selected");

  data[url] = shift("Lan", "Minh");
  await refetchAll();
  await dialog().findByText("2 members selected");

  await act(async () => {
    fireEvent.click(dialog().getByText("Vy"));
  });
  data[url] = shift("Lan");
  await refetchAll();
  expect(dialog().getByText("3 members selected")).toBeTruthy();
  await submit();
  expect(saved.at(-1)?.body).toMatchObject({ memberIds: ["Lan", "Minh", "Vy"] });
});

test("a removed time slot of a promotion stays removed when the server changes the promotion", async () => {
  const promotion = {
    _id: "r1",
    name: "Morning",
    code: "M1",
    type: "happy_hour",
    discountType: "percentage",
    discount: { percentage: 20 },
    applicableItems: "all_order",
    conditions: { timeSlots: [{ start: "08:00", end: "10:30" }, { start: "14:00", end: "16:00" }] },
    isActive: true,
    startDate: "2027-01-01T00:00:00.000Z",
    endDate: "2027-01-31T16:59:59.999Z",
    usageCount: 0,
  };
  data = { "/api/promotion": [promotion] };
  await show(PromotionManager);
  await click((await screen.findAllByTitle("Edit"))[0]);
  await click(dialog().getAllByRole("button", { name: "Remove" })[0]);
  type(/^Description/, "Typed");
  const timeSlots = [...promotion.conditions.timeSlots, { start: "18:00", end: "19:00" }];
  data["/api/promotion"] = [
    { ...promotion, name: "Early", description: "From the server", conditions: { timeSlots, daysOfWeek: ["monday"] } },
  ];
  await refetchAll();
  await screen.findAllByText("Early");
  const starts = dialog().getAllByLabelText<HTMLInputElement>(/^Start of time slot/);
  expect(starts.map(({ value }) => value)).toEqual(["14:00"]);
  // The other fields still follow the server, except for the typed one.
  await waitFor(() => expect(field(/^Promotion Name/).value).toBe("Early"));
  await submit();
  expect(saved[0].body).toMatchObject({
    name: "Early",
    description: "Typed",
    conditions: { timeSlots: [{ start: "14:00", end: "16:00" }], daysOfWeek: ["monday"] },
  });
});
