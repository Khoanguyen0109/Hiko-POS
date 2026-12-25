// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import StorageOverview from "./StorageOverview";

const { patchItem, createItem, enqueueSnackbar } = vi.hoisted(() => ({
  patchItem: vi.fn(),
  createItem: vi.fn(),
  enqueueSnackbar: vi.fn(),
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
      category: "",
      unit: "box",
      description: "Barista",
      contentQuantity: 1000,
      contentUnit: "ml",
      minStock: 1,
      maxStock: 30,
      totalStock: 7,
      stores: {
        s1: { itemId: "item-1", currentStock: 7, minStock: 2.125, maxStock: 20, unit: "box", isActive: true },
      },
    },
  ],
};

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/components/shared/FeaturePageHeader", () => ({ default: () => null }));
vi.mock("@/components/storage/ImportModal", () => ({ default: () => null }));
vi.mock("@/components/storage/ExportModal", () => ({ default: () => null }));
vi.mock("@/redux/api/endpoints", () => ({
  useGetStorageOverviewQuery: () => ({ data: overview, isLoading: false }),
  useGetTransferMismatchesQuery: () => ({}),
  usePatchStorageOverviewItemMutation: () => [patchItem],
  useCreateStorageItemMutation: () => [createItem],
}));

const openCell = (storeIndex: number): HTMLElement => {
  const row = screen.getByText("Oat milk").closest("tr")!;
  fireEvent.click(within(row).getAllByRole("button")[storeIndex]);
  return screen.getByRole("dialog");
};
const type = (label: string, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};
const click = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

beforeEach(() => {
  vi.resetAllMocks();
  for (const request of [patchItem, createItem]) request.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

afterEach(cleanup);

test("saves the unchanged limits of an item in one store", async () => {
  render(<StorageOverview />);
  expect(openCell(0).textContent).toContain("Hiko 1 (H1) · OAT · boxOn hand: 7 box");
  await click("Save");
  expect(patchItem).toHaveBeenCalledExactlyOnceWith({ id: "item-1", minStock: 2.125, maxStock: 20, isActive: true });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Item updated for this store", { variant: "success" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("saves changed limits, and an empty one as 0", async () => {
  render(<StorageOverview />);
  openCell(0);
  type("Min stock", "");
  type("Max stock", "12.5");
  fireEvent.click(screen.getByRole("checkbox", { name: "Active at this store" }));
  await click("Save");
  expect(patchItem).toHaveBeenCalledExactlyOnceWith({ id: "item-1", minStock: 0, maxStock: 12.5, isActive: false });
});

test.each([
  ["Min stock", "-1"],
  ["Min stock", "21"],
  ["Max stock", "2"],
  ["Max stock", ""],
])("refuses a %s of '%s'", async (label, value) => {
  render(<StorageOverview />);
  openCell(0);
  type(label, value);
  await click("Save");
  expect(patchItem).not.toHaveBeenCalled();
  type(label, "5");
  await click("Save");
  expect(patchItem).toHaveBeenCalledOnce();
});

test("stays open and says why saving failed", async () => {
  patchItem.mockReturnValue({ unwrap: () => Promise.reject({}) });
  render(<StorageOverview />);
  openCell(0);
  type("Min stock", "3");
  await click("Save");
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Failed to update item", { variant: "error" });
  expect(screen.getByLabelText<HTMLInputElement>("Min stock").value).toBe("3");
});

test("adds a copy of the item to a store without one", async () => {
  render(<StorageOverview />);
  openCell(1);
  expect(screen.queryByLabelText("Min stock")).toBeNull();
  await click("Add to this store");
  expect(createItem).toHaveBeenCalledExactlyOnceWith({
    name: "Oat milk",
    code: "OAT",
    category: "Ingredient",
    unit: "box",
    description: "Barista",
    contentQuantity: 1000,
    contentUnit: "ml",
    minStock: 1,
    maxStock: 30,
    storeIds: ["s2"],
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Oat milk added to Hiko 2", { variant: "success" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

// From here on: rules that the form did not have before.

test("shows the errors at the fields, and checks the maximum again when the minimum changes", async () => {
  render(<StorageOverview />);
  openCell(0);
  type("Min stock", "21");
  await click("Save");
  const error = "Max stock must be greater than or equal to min stock";
  expect(screen.getByText(error)).toBeTruthy();
  expect(enqueueSnackbar).not.toHaveBeenCalled();
  await act(async () => type("Min stock", "20"));
  expect(screen.queryByText(error)).toBeNull();
  await act(async () => type("Min stock", "-1"));
  expect(screen.getByText("Min stock must be a non-negative number")).toBeTruthy();
});
