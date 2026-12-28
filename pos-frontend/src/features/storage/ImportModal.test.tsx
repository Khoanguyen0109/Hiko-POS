// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps, ReactElement } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import ImportModal from "./ImportModal";

const { createImport, updateImport, enqueueSnackbar, itemsQuery } = vi.hoisted(() => ({
  createImport: vi.fn(),
  updateImport: vi.fn(),
  enqueueSnackbar: vi.fn(),
  itemsQuery: vi.fn(),
}));

const stores = [
  { _id: "store-1", name: "Hiko 1", code: "H1", isActive: true },
  { _id: "store-2", name: "Hiko 2", code: "H2", isActive: true },
  { _id: "store-3", name: "Closed", code: "H3", isActive: false },
];
const suppliers = [{ _id: "supplier-1", name: "Tea House", code: "TEA", phone: "0912345678", isActive: true }];
const matcha = {
  _id: "item-1",
  name: "Matcha",
  code: "MATCHA",
  unit: "kg",
  currentStock: 1.5,
  minStock: 1,
  averageCost: 100,
  lastPurchaseCost: 120,
  isActive: true,
};
const oatMilk = { ...matcha, _id: "item-2", name: "Oat milk", code: "OAT", unit: "box", averageCost: 0, lastPurchaseCost: 0 };

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("react-redux", () => ({
  useDispatch: vi.fn(),
  useSelector: (select: (state: unknown) => unknown) => select({ store: { activeStore: stores[0] } }),
}));
vi.mock("@/redux/api/endpoints", () => ({
  useGetStorageItemsQuery: itemsQuery,
  useGetActiveSuppliersQuery: () => ({ data: suppliers, currentData: suppliers }),
  useGetAllStoresQuery: () => ({ data: stores, currentData: stores }),
  useCreateStorageImportMutation: () => [createImport],
  useUpdateStorageImportMutation: () => [updateImport],
}));

const record = {
  _id: "import-1",
  storageItemId: { _id: "item-1", name: "Matcha", code: "MATCHA", unit: "kg" },
  quantity: 2.25,
  unit: "kg",
  unitCost: 150.5,
  totalCost: 338.625,
  source: "supplier" as const,
  supplierId: { _id: "supplier-1", name: "Tea House" },
  supplierInvoice: "INV-1",
  status: "pending" as const,
  importDate: "2026-12-20T05:00:00.000Z",
};

const onClose = vi.fn();
const modal = (props: Partial<ComponentProps<typeof ImportModal>> = {}): ReactElement => (
  <ImportModal isOpen onClose={onClose} {...props} />
);

const input = (name: string): HTMLInputElement => {
  const element = document.querySelector<HTMLInputElement>(`[name="${name}"]`);
  if (!element) throw new Error(`No input ${name}`);
  return element;
};
const type = (name: string, value: string): void => {
  fireEvent.change(input(name), { target: { value } });
};
const choose = (name: string): void => {
  fireEvent.click(screen.getByRole("radio", { name }));
};
const itemInput = (): HTMLInputElement =>
  // The select of the store is a combobox too.
  screen.getByPlaceholderText("Search storage item by name or code...");
const pick = (search: string): void => {
  fireEvent.change(itemInput(), { target: { value: search } });
  fireEvent.mouseDown(within(screen.getByRole("listbox")).getByRole("option"));
};
const save = async (name = "Create Import"): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

const setItems = (items: unknown[]): void => {
  const result = { data: items, currentData: items };
  itemsQuery.mockReturnValue(result);
};

beforeEach(() => {
  vi.resetAllMocks();
  setItems([matcha, oatMilk]);
  createImport.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  updateImport.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

afterEach(cleanup);

test("creates an import with every field, and shows the total without rounding what it sends", async () => {
  render(modal());
  pick("matcha");
  type("quantity", "2.25");
  type("unitCost", "150.5");
  choose("Tea House (TEA)");
  type("supplierInvoice", "INV-1");
  expect(screen.getByText("338,625 VND")).toBeTruthy();
  expect(screen.getByText("Auto-calculated: 2.25 × 150.5")).toBeTruthy();
  expect(screen.getByText(/Phone: 0912345678/)).toBeTruthy();
  await save();

  expect(createImport).toHaveBeenCalledExactlyOnceWith({
    storageItemId: "item-1",
    quantity: 2.25,
    unitCost: 150.5,
    source: "supplier",
    supplierId: "supplier-1",
    supplierInvoice: "INV-1",
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Import created successfully!", { variant: "success" });
  expect(onClose).toHaveBeenCalledOnce();
});

test("leaves out the empty optional fields of a new import", async () => {
  render(modal());
  pick("oat");
  type("quantity", "0.01");
  type("unitCost", "0.01");
  await save();
  expect(createImport).toHaveBeenCalledExactlyOnceWith({
    storageItemId: "item-2",
    quantity: 0.01,
    unitCost: 0.01,
    source: "supplier",
  });
});

test("sends no cost or supplier for a transfer from another store", async () => {
  render(modal());
  pick("matcha");
  type("quantity", "3");
  type("unitCost", "150");
  choose("Tea House (TEA)");
  type("supplierInvoice", "INV-1");
  choose("From Store");
  expect(document.querySelector('[name="unitCost"]')).toBeNull();
  // The own store and closed stores are not offered.
  expect(screen.getAllByRole("radio", { name: /Hiko|Closed/ })).toHaveLength(1);
  choose("Hiko 2 (H2)");
  await save();
  expect(createImport).toHaveBeenCalledExactlyOnceWith({
    storageItemId: "item-1",
    quantity: 3,
    source: "from_store",
    sourceStore: "store-2",
  });
});

test("forgets the cost and the store when the source changes back", async () => {
  render(modal());
  pick("matcha");
  type("quantity", "3");
  type("unitCost", "150");
  choose("Tea House (TEA)");
  choose("From Store");
  choose("Hiko 2 (H2)");
  choose("Supplier");
  await save();
  expect(createImport).not.toHaveBeenCalled();

  type("unitCost", "140");
  await save();
  expect(createImport).toHaveBeenCalledExactlyOnceWith({
    storageItemId: "item-1",
    quantity: 3,
    unitCost: 140,
    source: "supplier",
  });
});

test("keeps the quantity and cost that were typed before the item is chosen", async () => {
  render(modal());
  type("quantity", "2");
  type("unitCost", "110");
  pick("matcha");
  expect([input("quantity").value, input("unitCost").value]).toEqual(["2", "110"]);
  expect(screen.getByText(/Current stock: 1.5 kg/).textContent).toContain("Last purchase: 120 VND");
});

test("sends the fields of an unchanged import", async () => {
  render(modal({ mode: "edit", importRecord: record }));
  await save("Update Import");
  expect(updateImport).toHaveBeenCalledExactlyOnceWith({
    id: "import-1",
    storageItemId: "item-1",
    quantity: 2.25,
    unitCost: 150.5,
    source: "supplier",
    supplierId: "supplier-1",
    supplierInvoice: "INV-1",
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Import updated successfully!", { variant: "success" });
});

test.each([
  ["quantity", "0"],
  ["quantity", "-1"],
  ["quantity", "1.005"],
  ["quantity", ""],
  ["unitCost", "0"],
  ["unitCost", "-1"],
  ["unitCost", "1.005"],
  ["unitCost", ""],
  // Twice the average cost of 100, as the backend refuses.
  ["unitCost", "200"],
])("refuses a %s of '%s'", async (name, value) => {
  render(modal());
  pick("matcha");
  type("quantity", "1");
  type("unitCost", "199.99");
  type(name, value);
  await save();
  expect(createImport).not.toHaveBeenCalled();

  type(name, "1");
  await save();
  expect(createImport).toHaveBeenCalledOnce();
});

test("says at once that a cost is too high", () => {
  render(modal());
  pick("matcha");
  type("unitCost", "199.99");
  expect(screen.getByText("Blocked at or above 2× last purchase (120 VND) or 2× average (100 VND).")).toBeTruthy();
  type("unitCost", "240");
  expect(screen.getByText("Unit cost is at least double the last purchase cost (120 VND).")).toBeTruthy();
});

test("needs an item and, for a transfer, a store", async () => {
  render(modal());
  choose("From Store");
  type("quantity", "1");
  choose("Hiko 2 (H2)");
  await save();
  expect(createImport).not.toHaveBeenCalled();
  cleanup();

  render(modal());
  pick("matcha");
  type("quantity", "1");
  choose("From Store");
  await save();
  expect(createImport).not.toHaveBeenCalled();
});

test("imports into the store that is picked, starting with the active one", async () => {
  render(modal({ storeOptions: [stores[1], stores[0]] }));
  const storeSelect = (): HTMLSelectElement => screen.getByRole("dialog").querySelector("select")!;
  expect(storeSelect().value).toBe("store-1");
  pick("matcha");
  choose("Tea House (TEA)");
  type("quantity", "1");
  type("unitCost", "100");

  fireEvent.change(storeSelect(), { target: { value: "store-2" } });
  expect(itemsQuery).toHaveBeenLastCalledWith({ isActive: true, storeId: "store-2" }, { skip: false });
  expect(itemInput().value).toBe("");
  await save();
  expect(createImport).not.toHaveBeenCalled();

  pick("oat");
  await save();
  expect(createImport).toHaveBeenCalledExactlyOnceWith({
    storageItemId: "item-2",
    quantity: 1,
    unitCost: 100,
    source: "supplier",
    storeId: "store-2",
  });
});

test("keeps the form open and shows why saving failed", async () => {
  createImport.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Storage item is not active" } }) });
  render(modal());
  pick("matcha");
  type("quantity", "1");
  type("unitCost", "100");
  await save();
  expect(screen.getByText("Storage item is not active")).toBeTruthy();
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Storage item is not active", { variant: "error" });
  expect(input("quantity").value).toBe("1");
  expect(onClose).not.toHaveBeenCalled();
});

test("clears the supplier and the invoice of an import", async () => {
  render(modal({ mode: "edit", importRecord: record }));
  choose("None");
  type("supplierInvoice", "");
  await save("Update Import");
  expect(updateImport).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ supplierId: "", supplierInvoice: "" }));
});

test("shows each error at its field", async () => {
  render(modal());
  await save();
  for (const message of [
    "Please select a storage item",
    "Quantity must be greater than 0",
    "Unit cost must be greater than 0",
  ]) {
    expect(screen.getByText(message)).toBeTruthy();
  }
  expect(itemInput().getAttribute("aria-invalid")).toBe("true");
  choose("From Store");
  await save();
  expect(screen.getByText("Please select the source store")).toBeTruthy();
});

test("checks the cost again when the costs of the item change", async () => {
  const { rerender } = render(modal());
  pick("matcha");
  type("quantity", "1");
  type("unitCost", "200");
  await save();
  const error = "Unit cost is at least double the average cost (100 VND).";
  expect(screen.getByText(error)).toBeTruthy();

  setItems([{ ...matcha, averageCost: 150 }]);
  await act(async () => rerender(modal()));
  expect(screen.queryByText(error)).toBeNull();
  await save();
  expect(createImport).toHaveBeenCalledOnce();
});

test("offers no items of the last store while those of another one load", () => {
  itemsQuery.mockReturnValue({ data: [matcha], currentData: undefined });
  render(modal({ storeOptions: stores }));
  fireEvent.focus(itemInput());
  expect(screen.getByText("No storage items found")).toBeTruthy();
});

test("starts empty again after an import was edited", () => {
  const { rerender } = render(modal({ mode: "edit", importRecord: record }));
  type("quantity", "9");
  rerender(modal({ isOpen: false }));
  rerender(modal());
  expect([itemInput().value, input("quantity").value, input("unitCost").value]).toEqual(["", "", ""]);
});

test("forgets the errors of the cost and the store when the source changes", async () => {
  render(modal());
  await save();
  const costError = "Unit cost must be greater than 0";
  expect(screen.getByText(costError)).toBeTruthy();
  choose("From Store");
  choose("Supplier");
  expect(screen.queryByText(costError)).toBeNull();

  choose("From Store");
  await save();
  const storeError = "Please select the source store";
  expect(screen.getByText(storeError)).toBeTruthy();
  choose("Supplier");
  choose("From Store");
  expect(screen.queryByText(storeError)).toBeNull();
});

test("keeps what was typed when the stores load after the sheet was opened", async () => {
  const { rerender } = render(modal({ storeOptions: [] }));
  pick("matcha");
  type("quantity", "2");
  type("unitCost", "110");
  choose("Tea House (TEA)");
  await act(async () => rerender(modal({ storeOptions: [stores[1], stores[0]] })));
  await save();
  expect(createImport).toHaveBeenCalledExactlyOnceWith({
    storageItemId: "item-1",
    quantity: 2,
    unitCost: 110,
    source: "supplier",
    supplierId: "supplier-1",
    storeId: "store-1",
  });
});

test("forgets the item and supplier of the active store when that one cannot be chosen", async () => {
  const { rerender } = render(modal({ storeOptions: [] }));
  pick("matcha");
  type("quantity", "2");
  type("unitCost", "110");
  choose("Tea House (TEA)");
  await act(async () => rerender(modal({ storeOptions: [stores[1]] })));
  expect([itemInput().value, input("quantity").value]).toEqual(["", "2"]);
  await save();
  expect(createImport).not.toHaveBeenCalled();
  pick("oat");
  await save();
  expect(createImport).toHaveBeenCalledExactlyOnceWith({
    storageItemId: "item-2",
    quantity: 2,
    unitCost: 110,
    source: "supplier",
    storeId: "store-2",
  });
});
