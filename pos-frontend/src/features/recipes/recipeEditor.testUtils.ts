import { act, fireEvent, screen, within } from "@testing-library/react";

/** Storage items with every kind of unit: none to convert, a package, and one that was removed. */
export const matcha = {
  _id: "matcha",
  name: "Matcha",
  code: "MATCHA",
  unit: "kg",
  averageCost: 1_000_000,
  isActive: true,
};
export const oatMilk = {
  _id: "oat",
  name: "Oat milk",
  code: "OAT",
  unit: "box",
  contentQuantity: 1000,
  contentUnit: "ml",
  averageCost: 35_000,
  isActive: true,
};
export const straw = { _id: "straw", name: "Straw", code: "STRAW", unit: "piece", averageCost: 500.5, isActive: true };
export const oldSyrup = {
  _id: "syrup",
  name: "Old syrup",
  code: "SYRUP",
  unit: "liter",
  averageCost: 200_000,
  isActive: false,
};

const at = <Value>(values: ArrayLike<Value>, index: number): Value => {
  const value = values[index];
  if (value === undefined) throw new Error(`Only ${values.length} found, no index ${index}`);
  return value;
};

export const itemInput = (row: number): HTMLInputElement =>
  at(screen.getAllByPlaceholderText<HTMLInputElement>("Search storage item by name or code..."), row);
export const quantityInput = (row: number): HTMLInputElement =>
  at(screen.getAllByPlaceholderText<HTMLInputElement>("Qty"), row);
export const unitSelect = (row: number): HTMLSelectElement => {
  const selects = [...document.querySelectorAll("select")];
  return at(
    selects.filter(({ options }) => ![...options].some(({ text }) => text.startsWith("Choose a "))),
    row
  );
};
export const unitChoices = (row: number): string[] =>
  [...unitSelect(row).options].filter(({ disabled }) => !disabled).map(({ value }) => value);

/** The input or textarea under a label. */
export const fieldOf = (label: string, index = 0): HTMLInputElement => {
  const field = at(screen.getAllByText(label), index).parentElement?.querySelector("input, textarea");
  if (!field) throw new Error(`No field ${label}`);
  // The tests only read and change its value, which a textarea has as well.
  return field as HTMLInputElement;
};

export const setValue = (element: HTMLElement, value: string): void => {
  fireEvent.change(element, { target: { value } });
};
export const pickItem = (row: number, search: string): void => {
  setValue(itemInput(row), search);
  fireEvent.mouseDown(within(screen.getByRole("listbox")).getByRole("option"));
};
export const setLine = (row: number, search: string, quantity: string, unit?: string): void => {
  pickItem(row, search);
  setValue(quantityInput(row), quantity);
  if (unit) setValue(unitSelect(row), unit);
};
export const addLine = (section = 0): void => {
  fireEvent.click(at(screen.getAllByRole("button", { name: "Add storage item" }), section));
};
export const removeLine = (row: number): void => {
  fireEvent.click(at(screen.getAllByTitle("Remove line"), row));
};
export const save = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save recipe" }));
  });
};

/** All text, with plain spaces, because amounts are written with a special one. */
export const shownText = (): string => (document.body.textContent ?? "").replace(/\s/g, " ");
export const lineCosts = (): string[] =>
  screen.getAllByText("Line cost").map((label) => (label.nextElementSibling?.textContent ?? "").replace(/\s/g, " "));
