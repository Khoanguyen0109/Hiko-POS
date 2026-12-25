// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps, ReactElement } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { makePartial } from "@/shared/ui/form/partialInput.testUtils";
import ExportModal from "./ExportModal";

const { createExport, updateExport, enqueueSnackbar, itemsQuery } = vi.hoisted(() => ({
  createExport: vi.fn(),
  updateExport: vi.fn(),
  enqueueSnackbar: vi.fn(),
  itemsQuery: vi.fn(),
}));

const stores = [
  { _id: "store-1", name: "Hiko 1", code: "H1", isActive: true },
  { _id: "store-2", name: "Hiko 2", code: "H2", isActive: true },
];
const matcha = {
  _id: "item-1",
  name: "Matcha",
  code: "MATCHA",
  unit: "kg",
  currentStock: 1.5,
  minStock: 2,
  isActive: true,
};
const oatMilk = { ...matcha, _id: "item-2", name: "Oat milk", code: "OAT", unit: "box", currentStock: 8 };

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("react-redux", () => ({
  useDispatch: vi.fn(),
  useSelector: (select: (state: unknown) => unknown) => select({ store: { activeStore: stores[0] } }),
}));
vi.mock("@/redux/api/endpoints", () => ({
  useGetStorageItemsQuery: itemsQuery,
  useGetAllStoresQuery: () => ({ data: stores, currentData: stores }),
  useCreateStorageExportMutation: () => [createExport],
  useUpdateStorageExportMutation: () => [updateExport],
}));

const record = {
  _id: "export-1",
  storageItemId: { _id: "item-1", name: "Matcha", code: "MATCHA", unit: "kg" },
  quantity: 2.25,
  unit: "kg",
  reason: "to_store" as const,
  destinationStore: "store-2",
  status: "completed" as const,
  // Already December 26 in Vietnam.
  exportDate: "2026-12-25T18:30:00.000Z",
};
const savedRecord = {
  id: "export-1",
  storageItemId: "item-1",
  quantity: 2.25,
  reason: "to_store",
  destinationStore: "store-2",
  // Noon in Vietnam on the same day.
  exportDate: "2026-12-26T05:00:00.000Z",
};

const onClose = vi.fn();
const modal = (props: Partial<ComponentProps<typeof ExportModal>> = {}): ReactElement => (
  <ExportModal isOpen onClose={onClose} {...props} />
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
const save = async (name = "Create Export"): Promise<void> => {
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
  createExport.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  updateExport.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

afterEach(cleanup);

test("creates an export without a date, which the backend sets", async () => {
  render(modal());
  pick("matcha");
  expect(screen.getByText(/Low stock alert! .* \(2 kg\)/)).toBeTruthy();
  type("quantity", "0.25");
  expect(screen.getByText("Remaining stock after export: 1.25 kg")).toBeTruthy();
  await save();
  expect(createExport).toHaveBeenCalledExactlyOnceWith({ storageItemId: "item-1", quantity: 0.25, reason: "production" });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Export created successfully!", { variant: "success" });
  expect(onClose).toHaveBeenCalledOnce();
});

test("sends the store of a transfer, which needs one", async () => {
  render(modal());
  pick("oat");
  type("quantity", "2");
  choose("To Store");
  await save();
  expect(createExport).not.toHaveBeenCalled();
  choose("Hiko 2 (H2)");
  await save();
  expect(createExport).toHaveBeenCalledExactlyOnceWith({
    storageItemId: "item-2",
    quantity: 2,
    reason: "to_store",
    destinationStore: "store-2",
  });
});

test("forgets the store of a transfer with another reason", async () => {
  render(modal());
  pick("oat");
  type("quantity", "2");
  choose("To Store");
  choose("Hiko 2 (H2)");
  choose("Damaged");
  choose("To Store");
  expect(screen.getByRole<HTMLInputElement>("radio", { name: "Hiko 2 (H2)" }).checked).toBe(false);
  choose("Damaged");
  await save();
  expect(createExport).toHaveBeenCalledExactlyOnceWith({ storageItemId: "item-2", quantity: 2, reason: "damaged" });
});

test("saves an unchanged export on the same Vietnam day", async () => {
  render(modal({ mode: "edit", exportRecord: record }));
  expect(input("exportDate").value).toBe("2026-12-26");
  await save("Update Export");
  expect(updateExport).toHaveBeenCalledExactlyOnceWith(savedRecord);
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Export updated successfully!", { variant: "success" });
});

test("saves the day, item, quantity and reason that were changed", async () => {
  render(modal({ mode: "edit", exportRecord: record }));
  type("exportDate", "2026-12-01");
  pick("oat");
  type("quantity", "8");
  choose("Used");
  await save("Update Export");
  expect(updateExport).toHaveBeenCalledExactlyOnceWith({
    id: "export-1",
    storageItemId: "item-2",
    quantity: 8,
    reason: "production",
    exportDate: "2026-12-01T05:00:00.000Z",
  });
});

test("cannot export more than the stock", async () => {
  render(modal());
  pick("matcha");
  type("quantity", "1.51");
  await save();
  expect(createExport).not.toHaveBeenCalled();
  type("quantity", "1.5");
  await save();
  expect(createExport).toHaveBeenCalledOnce();
});

test("counts the saved quantity of an export as available, but only for its own item", async () => {
  render(modal({ mode: "edit", exportRecord: record }));
  type("quantity", "3.76");
  await save("Update Export");
  expect(updateExport).not.toHaveBeenCalled();
  type("quantity", "3.75");
  expect(await screen.findByText("Remaining stock after export: 0 kg")).toBeTruthy();
  await save("Update Export");
  expect(updateExport).toHaveBeenCalledOnce();

  pick("oat");
  type("quantity", "8.01");
  await save("Update Export");
  expect(updateExport).toHaveBeenCalledOnce();
});

test("uses the new stock when it changes while the form is open", async () => {
  const { rerender } = render(modal());
  pick("oat");
  type("quantity", "8");
  setItems([matcha, { ...oatMilk, currentStock: 3 }]);
  rerender(modal());
  expect(input("quantity").value).toBe("8");
  await save();
  expect(createExport).not.toHaveBeenCalled();

  setItems([matcha, { ...oatMilk, currentStock: 9 }]);
  rerender(modal());
  expect(await screen.findByText("Remaining stock after export: 1 box")).toBeTruthy();
  await save();
  expect(createExport).toHaveBeenCalledOnce();
});

test("leaves the check to the backend while the item is unknown", async () => {
  setItems([]);
  render(modal({ mode: "edit", exportRecord: { ...record, quantity: 100 } }));
  await save("Update Export");
  expect(updateExport).toHaveBeenCalledExactlyOnceWith({ ...savedRecord, quantity: 100 });
});

test.each(["0", "-1", "1.005", ""])("refuses a quantity of '%s'", async (value) => {
  render(modal());
  pick("oat");
  type("quantity", value);
  await save();
  expect(createExport).not.toHaveBeenCalled();
});

test("needs a date when editing", async () => {
  render(modal({ mode: "edit", exportRecord: record }));
  type("exportDate", "");
  await save("Update Export");
  expect(updateExport).not.toHaveBeenCalled();
});

test("exports from the store that is picked, starting with the active one", async () => {
  render(modal({ storeOptions: [stores[1], stores[0]] }));
  const storeSelect = (): HTMLSelectElement => screen.getByRole("dialog").querySelector("select")!;
  expect(storeSelect().value).toBe("store-1");
  pick("matcha");
  type("quantity", "1");
  choose("To Store");
  choose("Hiko 2 (H2)");

  fireEvent.change(storeSelect(), { target: { value: "store-2" } });
  expect(itemsQuery).toHaveBeenLastCalledWith({ isActive: true, storeId: "store-2" }, { skip: false });
  expect(itemInput().value).toBe("");
  expect(screen.queryByRole("radio", { name: "Hiko 2 (H2)" })).toBeNull();
  pick("oat");
  await save();
  expect(createExport).not.toHaveBeenCalled();
  choose("Hiko 1 (H1)");
  await save();
  expect(createExport).toHaveBeenCalledExactlyOnceWith({
    storageItemId: "item-2",
    quantity: 1,
    reason: "to_store",
    destinationStore: "store-1",
    storeId: "store-2",
  });
});

test("keeps the form open and shows why saving failed", async () => {
  createExport.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Insufficient stock available" } }) });
  render(modal());
  pick("matcha");
  type("quantity", "1");
  await save();
  expect(screen.getByText("Insufficient stock available")).toBeTruthy();
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Insufficient stock available", { variant: "error" });
  expect(onClose).not.toHaveBeenCalled();
});

test("shows each error at its field", async () => {
  render(modal());
  choose("To Store");
  await save();
  for (const message of [
    "Please select a storage item",
    "Quantity must be greater than 0",
    "Please select the destination store",
  ]) {
    expect(screen.getByText(message)).toBeTruthy();
  }
});

test("refuses a date that is only partly filled instead of saving the old one", async () => {
  render(modal({ mode: "edit", exportRecord: record }));
  const date = makePartial(input("exportDate"));
  await save("Update Export");
  expect(screen.getByText("Enter a valid date")).toBeTruthy();
  expect(updateExport).not.toHaveBeenCalled();
  date.complete("2026-12-02");
  await save("Update Export");
  expect(updateExport).toHaveBeenCalledExactlyOnceWith({ ...savedRecord, exportDate: "2026-12-02T05:00:00.000Z" });
});

test("says at once that there is not enough stock, also when the stock changes later", async () => {
  const { rerender } = render(modal());
  pick("oat");
  type("quantity", "8.5");
  expect(screen.getByText("Insufficient stock. Available: 8 box")).toBeTruthy();
  type("quantity", "8");
  expect(screen.queryByText(/Insufficient stock/)).toBeNull();
  setItems([matcha, { ...oatMilk, currentStock: 3 }]);
  rerender(modal());
  expect(screen.getByText("Insufficient stock. Available: 3 box")).toBeTruthy();
});

test("offers no items of the last store while those of another one load", () => {
  itemsQuery.mockReturnValue({ data: [matcha], currentData: undefined });
  render(modal({ storeOptions: stores }));
  fireEvent.focus(itemInput());
  expect(screen.getByText("No storage items found")).toBeTruthy();
});

test("keeps what was typed when the stores load after the sheet was opened", async () => {
  const { rerender } = render(modal({ storeOptions: [] }));
  pick("oat");
  type("quantity", "2");
  choose("Damaged");
  await act(async () => rerender(modal({ storeOptions: [stores[1], stores[0]] })));
  await save();
  expect(createExport).toHaveBeenCalledExactlyOnceWith({
    storageItemId: "item-2",
    quantity: 2,
    reason: "damaged",
    storeId: "store-1",
  });
});

test("forgets the item of the active store when that one cannot be chosen", async () => {
  const { rerender } = render(modal({ storeOptions: [] }));
  pick("oat");
  type("quantity", "2");
  await act(async () => rerender(modal({ storeOptions: [stores[1]] })));
  expect([itemInput().value, input("quantity").value]).toEqual(["", "2"]);
  await save();
  expect(createExport).not.toHaveBeenCalled();
});
