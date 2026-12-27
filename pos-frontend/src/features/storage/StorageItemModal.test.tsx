// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps, ReactElement } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import StorageItemModal from "./StorageItemModal";

const { createItem, updateItem, patchItem, enqueueSnackbar, copiesQuery, storesQuery } = vi.hoisted(() => ({
  createItem: vi.fn(),
  updateItem: vi.fn(),
  patchItem: vi.fn(),
  enqueueSnackbar: vi.fn(),
  copiesQuery: vi.fn(),
  storesQuery: vi.fn(),
}));

const stores = [
  { _id: "store-1", name: "Hiko 1", code: "H1", isActive: true },
  { _id: "store-2", name: "Hiko 2", code: "H2", isActive: true },
  { _id: "store-3", name: "Hiko 3", code: "H3", isActive: true },
  { _id: "store-4", name: "Closed", code: "H4", isActive: false },
];

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("react-redux", () => ({
  useDispatch: vi.fn(),
  useSelector: (select: (state: unknown) => unknown) =>
    select({ store: { activeStore: stores[0] }, user: { role: "Admin" } }),
}));
vi.mock("@/redux/api/endpoints", () => ({
  useCreateStorageItemMutation: () => [createItem],
  useUpdateStorageItemMutation: () => [updateItem],
  usePatchStorageOverviewItemMutation: () => [patchItem],
  useGetAllStoresQuery: storesQuery,
  useGetMyStoresQuery: () => ({}),
  useGetStorageItemStoresQuery: copiesQuery,
}));

const item = {
  _id: "item-1",
  name: "Oat milk",
  code: "OAT",
  description: "Barista",
  category: "Milk",
  unit: "box" as const,
  contentQuantity: 946.35,
  contentUnit: "ml" as const,
  currentStock: 4,
  minStock: 0.5,
  maxStock: 20,
  averageCost: 35000.25,
  lastPurchaseCost: 36000,
  isActive: true,
};
const savedItem = {
  id: "item-1",
  name: "Oat milk",
  code: "OAT",
  description: "Barista",
  category: "Milk",
  unit: "box",
  contentQuantity: 946.35,
  contentUnit: "ml",
  minStock: 0.5,
  maxStock: 20,
  isActive: true,
};
const copies = [
  { storeId: "store-1", store: stores[0], exists: true, isActive: true, itemId: "item-1" },
  { storeId: "store-2", store: stores[1], exists: true, isActive: false, itemId: "item-2" },
  { storeId: "store-3", store: stores[2], exists: false, isActive: false, itemId: null },
];

const onClose = vi.fn();
const modal = (props: Partial<ComponentProps<typeof StorageItemModal>> = {}): ReactElement => (
  <StorageItemModal isOpen onClose={onClose} {...props} />
);

const input = (name: string): HTMLInputElement => {
  const element = document.querySelector<HTMLInputElement>(`[name="${name}"]`);
  if (!element) throw new Error(`No input ${name}`);
  return element;
};
const type = (name: string, value: string): void => {
  fireEvent.change(input(name), { target: { value } });
};
const toggleStore = (index: number): void => {
  fireEvent.click(screen.getAllByRole("checkbox")[index]);
};
const save = async (name = "Create Item"): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

beforeEach(() => {
  vi.resetAllMocks();
  storesQuery.mockReturnValue({ data: stores, currentData: stores });
  copiesQuery.mockReturnValue({ data: copies, currentData: copies });
  for (const request of [createItem, updateItem, patchItem]) {
    request.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  }
});

afterEach(cleanup);

test("creates an item in every active store with the usual limits", async () => {
  render(modal());
  type("name", "Matcha");
  type("code", "matcha");
  await save();
  expect(createItem).toHaveBeenCalledExactlyOnceWith({
    name: "Matcha",
    code: "matcha",
    category: "Ingredient",
    unit: "kg",
    minStock: 0,
    maxStock: 1000,
    averageCost: 0,
    lastPurchaseCost: 0,
    isActive: true,
    storeIds: ["store-1", "store-2", "store-3"],
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Storage item created in 3 stores", { variant: "success" });
  expect(onClose).toHaveBeenCalledOnce();
});

test("creates a packaged item with every field in one store", async () => {
  render(modal());
  const values = {
    name: "Oat milk",
    code: "OAT",
    description: "Barista",
    category: "Milk",
    // Before the content, whose inputs it shows.
    unit: "box",
    contentQuantity: 946.35,
    contentUnit: "g",
    minStock: 0.5,
    maxStock: 20,
    averageCost: 35000.25,
    lastPurchaseCost: 36000,
  };
  for (const [name, value] of Object.entries(values)) type(name, String(value));
  expect(screen.getByText("1 box = 946.35 g")).toBeTruthy();
  toggleStore(1);
  toggleStore(2);
  await save();
  expect(createItem).toHaveBeenCalledExactlyOnceWith({
    ...values,
    isActive: true,
    storeIds: ["store-1"],
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Storage item created successfully!", { variant: "success" });
});

test("sends the fields of an unchanged item, and touches no other store", async () => {
  render(modal({ mode: "edit", item }));
  await save("Update Item");
  expect(updateItem).toHaveBeenCalledExactlyOnceWith(savedItem);
  expect(createItem).not.toHaveBeenCalled();
  expect(patchItem).not.toHaveBeenCalled();
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Storage item updated successfully!", { variant: "success" });
});

test("sends the costs only when the user changed them", async () => {
  render(modal({ mode: "edit", item }));
  type("name", "Oat drink");
  await save("Update Item");
  expect(updateItem).toHaveBeenLastCalledWith({ ...savedItem, name: "Oat drink" });
  type("averageCost", "34000");
  await save("Update Item");
  expect(updateItem).toHaveBeenLastCalledWith({ ...savedItem, name: "Oat drink", averageCost: 34000 });
});

test("adds, activates and deactivates copies in the chosen stores", async () => {
  render(modal({ mode: "edit", item }));
  toggleStore(0);
  toggleStore(1);
  toggleStore(2);
  type("minStock", "1.25");
  await save("Update Item");
  expect(updateItem).toHaveBeenCalledExactlyOnceWith({ ...savedItem, minStock: 1.25, isActive: false });
  expect(patchItem).toHaveBeenCalledExactlyOnceWith({ id: "item-2", isActive: true });
  // A copy starts without the costs of this store.
  expect(createItem).toHaveBeenCalledExactlyOnceWith({
    name: "Oat milk",
    code: "OAT",
    description: "Barista",
    category: "Milk",
    unit: "box",
    minStock: 1.25,
    maxStock: 20,
    contentQuantity: 946.35,
    contentUnit: "ml",
    isActive: true,
    storeIds: ["store-3"],
  });
});

test("forgets the package content with a unit that has none", async () => {
  render(modal({ mode: "edit", item }));
  type("unit", "liter");
  expect(document.querySelector('[name="contentQuantity"]')).toBeNull();
  await save("Update Item");
  expect(updateItem).toHaveBeenCalledExactlyOnceWith({
    ...savedItem,
    unit: "liter",
    contentQuantity: undefined,
    contentUnit: undefined,
  });
  type("unit", "pack");
  expect(input("contentQuantity").value).toBe("");
});

test.each([
  { name: " " },
  { code: " " },
  { minStock: "-1" },
  { minStock: "1.005" },
  { maxStock: "-1" },
  { minStock: "21" },
  { averageCost: "-1" },
  { lastPurchaseCost: "1.005" },
  { contentQuantity: "" },
  { contentQuantity: "0" },
  { contentQuantity: "-5" },
])("refuses %j", async (values) => {
  render(modal({ mode: "edit", item }));
  for (const [name, value] of Object.entries(values)) type(name, value);
  await save("Update Item");
  expect(updateItem).not.toHaveBeenCalled();
});

test("needs at least one store", async () => {
  render(modal());
  type("name", "Matcha");
  type("code", "MATCHA");
  for (const index of [0, 1, 2]) toggleStore(index);
  await save();
  expect(createItem).not.toHaveBeenCalled();
  toggleStore(1);
  await save();
  expect(createItem).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ storeIds: ["store-2"] }));
});

test("keeps the form open and shows why saving failed", async () => {
  updateItem.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Code already exists" } }) });
  render(modal({ mode: "edit", item }));
  toggleStore(1);
  await save("Update Item");
  expect(screen.getByText("Code already exists")).toBeTruthy();
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Code already exists", { variant: "error" });
  expect(patchItem).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
});

test("only shows the item in view mode", () => {
  render(modal({ mode: "view", item }));
  const dialog = screen.getByRole("dialog", { name: "View Storage Item" });
  const controls = dialog.querySelectorAll("input, select, textarea");
  expect(controls).toHaveLength(15);
  expect([...controls].every((control) => control.matches(":disabled"))).toBe(true);
  expect(within(dialog).queryByRole("button", { name: /Item|Cancel/ })).toBeNull();
});

test("clears the description and saves a maximum of 0", async () => {
  render(modal({ mode: "edit", item: { ...item, minStock: 0, maxStock: 0 } }));
  expect(input("maxStock").value).toBe("0");
  type("description", "");
  await save("Update Item");
  expect(updateItem).toHaveBeenCalledExactlyOnceWith({ ...savedItem, description: "", minStock: 0, maxStock: 0 });
});

test("shows each error at its field", async () => {
  render(modal());
  type("unit", "box");
  type("minStock", "2000");
  for (const index of [0, 1, 2]) toggleStore(index);
  await save();
  for (const message of [
    "Item name is required",
    "Item code is required",
    "Enter how much content is in each box/pack/bag (e.g. 1000 ml)",
    "Max stock must be greater than or equal to min stock",
    "Select at least one store",
  ]) {
    expect(screen.getByText(message)).toBeTruthy();
  }
});

test("cannot save while the copies of the item load, and never uses those of the last item", async () => {
  copiesQuery.mockReturnValue({ data: copies, currentData: undefined, isFetching: true });
  const { rerender } = render(modal({ mode: "edit", item }));
  expect(screen.getByText("Loading stores...")).toBeTruthy();
  expect(screen.queryByRole("checkbox")).toBeNull();
  await save("Update Item");
  expect(updateItem).not.toHaveBeenCalled();

  copiesQuery.mockReturnValue({ data: copies, currentData: copies, isFetching: false });
  rerender(modal({ mode: "edit", item }));
  await save("Update Item");
  expect(updateItem).toHaveBeenCalledOnce();
});

test("can still save the item when its copies cannot be loaded", async () => {
  copiesQuery.mockReturnValue({ currentData: undefined, isFetching: false, isError: true });
  render(modal({ mode: "edit", item: { ...item, isActive: false } }));
  await save("Update Item");
  expect(updateItem).toHaveBeenCalledExactlyOnceWith({ ...savedItem, isActive: false });
});

test("keeps the choices of the user when the copies load again", async () => {
  const { rerender } = render(modal({ mode: "edit", item }));
  toggleStore(1);
  const newCopies = copies.map((copy) => ({ ...copy }));
  copiesQuery.mockReturnValue({ data: newCopies, currentData: newCopies });
  rerender(modal({ mode: "edit", item }));
  await save("Update Item");
  expect(patchItem).toHaveBeenCalledExactlyOnceWith({ id: "item-2", isActive: true });
});

test("does not activate an inactive item because another one has the same code", async () => {
  render(modal({ mode: "edit", item: { ...item, isActive: false } }));
  toggleStore(1);
  await save("Update Item");
  expect(updateItem).toHaveBeenCalledExactlyOnceWith({ ...savedItem, isActive: false });
});

test("checks the maximum again when the minimum changes after a failed save", async () => {
  render(modal({ mode: "edit", item }));
  type("minStock", "21");
  await save("Update Item");
  const error = "Max stock must be greater than or equal to min stock";
  expect(screen.getByText(error)).toBeTruthy();
  await act(async () => type("minStock", "20"));
  expect(screen.queryByText(error)).toBeNull();
  await act(async () => type("minStock", "22"));
  expect(screen.getByText(error)).toBeTruthy();
});
