// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import StorageOverview from "./StorageOverview";

const { getTransferMismatches } = vi.hoisted(() => ({
  getTransferMismatches: vi.fn(),
}));

const overview = {
  stores: [
    { _id: "s1", name: "Hiko 1", code: "H1" },
    { _id: "s2", name: "Hiko 2", code: "H2" },
  ],
  items: [
    {
      name: "Oat milk",
      code: "OAT",
      category: "Dairy",
      unit: "box",
      totalStock: 7,
      lowStoreCount: 0,
      gap: 3,
      lowest: { stock: 2, storeCode: "H1" },
      highest: { stock: 5, storeCode: "H2" },
      stores: { s1: { itemId: "item-1", currentStock: 2, minStock: 1, maxStock: 10, unit: "box", isActive: true } },
    },
    {
      name: "Green tea powder",
      code: "GTP",
      category: "Tea",
      unit: "kg",
      totalStock: 1,
      lowStoreCount: 1,
      gap: 0,
      lowest: { stock: 0.2, storeCode: "H1" },
      highest: { stock: 0.8, storeCode: "H2" },
      stores: { s1: { itemId: "item-2", currentStock: 0.2, minStock: 1, maxStock: 5, unit: "kg", isActive: true, isLowStock: true } },
    },
  ],
};

const mismatches = {
  notReceived: [
    {
      id: "nr1",
      itemName: "Oat milk",
      itemCode: "OAT",
      quantity: 2,
      unit: "box",
      sourceStoreName: "Hiko 1",
      destinationStoreName: "Hiko 2",
      date: "2026-12-10T00:00:00.000Z",
      number: "EXP-1",
      ageHours: 60,
    },
  ],
  importWithoutExport: [],
  quantityDiffers: [],
  matched: [],
};

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
vi.mock("@/components/storage/ImportModal", () => ({ default: (): null => null }));
vi.mock("@/components/storage/ExportModal", () => ({ default: (): null => null }));
vi.mock("@/components/storage/StoreItemSheet", () => ({ default: (): null => null }));
vi.mock("@/redux/api/endpoints", () => ({
  useGetStorageOverviewQuery: () => ({ data: overview, isLoading: false }),
  useGetTransferMismatchesQuery: (params: unknown, options?: { skip?: boolean }) => {
    if (!options?.skip) getTransferMismatches(params);
    return { data: mismatches, isLoading: false };
  },
}));

afterEach(() => {
  cleanup();
  getTransferMismatches.mockClear();
});

test("filters the comparison table by search, category and low stock only", () => {
  render(<MemoryRouter><StorageOverview /></MemoryRouter>);
  expect(screen.getByText("Oat milk")).toBeTruthy();
  expect(screen.getByText("Green tea powder")).toBeTruthy();

  fireEvent.change(screen.getByPlaceholderText("Search by name or code..."), { target: { value: "oat" } });
  expect(screen.getByText("Oat milk")).toBeTruthy();
  expect(screen.queryByText("Green tea powder")).toBeNull();
  fireEvent.change(screen.getByPlaceholderText("Search by name or code..."), { target: { value: "" } });

  fireEvent.change(screen.getByDisplayValue("All categories"), { target: { value: "Tea" } });
  expect(screen.queryByText("Oat milk")).toBeNull();
  expect(screen.getByText("Green tea powder")).toBeTruthy();
  fireEvent.change(screen.getByDisplayValue("Tea"), { target: { value: "all" } });

  fireEvent.click(screen.getByRole("button", { name: "Low stock only" }));
  expect(screen.queryByText("Oat milk")).toBeNull();
  expect(screen.getByText("Green tea powder")).toBeTruthy();
});

test("switches to the transfer gaps tab, requests the default date range, and shows the problem count", async () => {
  render(<MemoryRouter><StorageOverview /></MemoryRouter>);
  fireEvent.click(screen.getByRole("tab", { name: /Transfer gaps/ }));
  await waitFor(() => expect(getTransferMismatches).toHaveBeenCalled());
  const [params] = getTransferMismatches.mock.calls[getTransferMismatches.mock.calls.length - 1] as [{ from: string; to: string }];
  expect(params.from <= params.to).toBe(true);
  expect(screen.getByText("Not received (1)")).toBeTruthy();
  expect(screen.getByText("Import with no export (0)")).toBeTruthy();
  expect(screen.getByText("Quantity differs (0)")).toBeTruthy();
  expect(screen.getByText("2 days")).toBeTruthy();
});

test("does not request transfer gaps while the comparison tab is open", () => {
  render(<MemoryRouter><StorageOverview /></MemoryRouter>);
  expect(getTransferMismatches).not.toHaveBeenCalled();
});
