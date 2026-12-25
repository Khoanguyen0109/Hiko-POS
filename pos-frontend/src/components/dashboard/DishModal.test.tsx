// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import DishModal from "./DishModal";

const { api, queries, role, enqueueSnackbar } = vi.hoisted(() => ({
  api: { createDish: vi.fn(), updateDish: vi.fn(), saveDishStores: vi.fn(), upsertDishStore: vi.fn() },
  queries: { catalog: {} as object, stores: {} as object, dishStores: {} as object, dishStore: {} as object },
  role: { isAdmin: true, canManageStore: true },
  enqueueSnackbar: vi.fn(),
}));

const stores = [
  { _id: "s1", name: "Hiko 1", code: "H1", isActive: true },
  { _id: "s2", name: "Hiko 2", code: "H2", isActive: true },
  { _id: "s3", name: "Closed", code: "H3", isActive: false },
];

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("react-redux", () => ({
  useDispatch: vi.fn(),
  useSelector: (select: (state: unknown) => unknown) => select({ store: { activeStore: stores[0] } }),
}));
vi.mock("@/shared/hooks/useAuthRole", () => ({ useAuthRole: () => role }));
vi.mock("@/redux/api/endpoints/catalogEndpoints", () => ({
  useGetCategoriesQuery: () => ({ data: [{ _id: "c1", name: "Tea" }, { _id: "c2", name: "Food" }], isLoading: false }),
  useGetDishByIdQuery: (_id: string, { skip }: { skip: boolean }) => (skip ? {} : queries.catalog),
  useGetDishStoresQuery: (_id: string, { skip }: { skip: boolean }) => (skip ? {} : queries.dishStores),
  useGetDishStoreQuery: (_id: string, { skip }: { skip: boolean }) => (skip ? {} : queries.dishStore),
  useCreateDishMutation: () => [api.createDish, { isLoading: false }],
  useUpdateDishMutation: () => [api.updateDish, { isLoading: false }],
  useSaveDishStoresMutation: () => [api.saveDishStores, { isLoading: false }],
  useUpsertDishStoreMutation: () => [api.upsertDishStore, { isLoading: false }],
}));
vi.mock("@/redux/api/endpoints/peopleEndpoints", () => ({
  useGetAllStoresQuery: (_: undefined, { skip }: { skip: boolean }) => (skip ? {} : queries.stores),
}));

const dish = {
  _id: "d1",
  name: "Matcha latte",
  price: 45000,
  category: { _id: "c1", name: "Tea" },
  note: "Cold",
  image: "https://hiko.vn/latte.png",
  hasSizeVariants: false,
  sizeVariants: [],
  isAvailable: true,
};
const sizedDish = {
  ...dish,
  hasSizeVariants: true,
  sizeVariants: [
    { _id: "v1", size: "Medium", price: 45000, cost: 9000, isDefault: false },
    { _id: "v2", size: "Extra Large", price: 60000.5, cost: 12000, isDefault: true },
  ],
};
const savedDish = {
  dishId: "d1",
  name: "Matcha latte",
  price: 45000,
  category: "c1",
  note: "Cold",
  image: "https://hiko.vn/latte.png",
  hasSizeVariants: false,
  isAvailable: true,
};
const inherited = (storeId: string): object => ({ storeId, inherit: true });
const overlay = (storeId: string, changes: object = {}): object => ({
  storeId,
  exists: true,
  isAvailable: true,
  price: null,
  sizeVariants: [],
  ...changes,
});

const onClose = vi.fn();
const modal = (editingDish: object | null): ReactElement => (
  <DishModal onClose={onClose} editingDish={editingDish as never} />
);
const open = (editingDish: object | null = null): ReturnType<typeof render> => {
  if (editingDish) queries.catalog = { data: editingDish, isLoading: false };
  return render(modal(editingDish));
};

const type = (input: HTMLElement, value: string): void => {
  fireEvent.change(input, { target: { value } });
};
const prices = (): HTMLElement[] => screen.getAllByPlaceholderText("Price");
/** The inputs in the card of a store: its checkbox first, then its prices. */
const storeInputs = (name: string): HTMLInputElement[] => {
  const card = screen.getByText(name).closest<HTMLElement>(".rounded-lg");
  return Array.from(card?.querySelectorAll("input") ?? []);
};
const check = (label: RegExp, index = 0): void => {
  const inputs = screen.getAllByText(label).map((node) => {
    const input = node.closest("label")?.querySelector("input") ?? node.parentElement?.querySelector("input");
    if (!input) throw new Error(`No input for ${String(label)}`);
    return input;
  });
  fireEvent.click(inputs[index]);
};
const save = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /^(Add|Update) Dish$/ }));
  });
};

const fillNewDish = (): void => {
  type(screen.getByPlaceholderText("Enter dish name"), "Hojicha");
  type(screen.getAllByRole("combobox")[0], "c2");
};

beforeEach(() => {
  vi.resetAllMocks();
  for (const mutation of Object.values(api)) mutation.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  api.createDish.mockReturnValue({ unwrap: () => Promise.resolve({ _id: "d9" }) });
  Object.assign(role, { isAdmin: true, canManageStore: true });
  queries.stores = { data: stores, isLoading: false };
  queries.dishStores = { data: [], isLoading: false };
  queries.dishStore = { data: { exists: false, isAvailable: true, price: null, sizeVariants: [] }, isLoading: false };
});

afterEach(cleanup);

test("creates a dish with one price, then saves the active stores", async () => {
  open();
  fillNewDish();
  type(screen.getByPlaceholderText("Enter selling price"), "45000.5");
  type(storeInputs("Hiko 1")[1], "0");
  fireEvent.click(storeInputs("Hiko 2")[0]);
  await save();

  expect(api.createDish).toHaveBeenCalledExactlyOnceWith({
    name: "Hojicha",
    price: 45000.5,
    category: "c2",
    note: "",
    image: "",
    hasSizeVariants: false,
    isAvailable: true,
  });
  expect(api.saveDishStores).toHaveBeenCalledExactlyOnceWith({
    dishId: "d9",
    overlays: [
      { storeId: "s1", inherit: false, isAvailable: true, price: 0, sizeVariants: [] },
      { storeId: "s2", inherit: false, isAvailable: false, price: null, sizeVariants: [] },
    ],
  });
  expect(onClose).toHaveBeenCalledOnce();
  expect(enqueueSnackbar).toHaveBeenCalledWith("Dish created successfully!", expect.objectContaining({ variant: "success" }));
});

test("accepts a price of 0", async () => {
  open();
  fillNewDish();
  type(screen.getByPlaceholderText("Enter selling price"), "0");
  await save();
  expect(api.createDish).toHaveBeenCalledWith(expect.objectContaining({ price: 0 }));
});

test("creates a dish with sizes, whose first size is the default", async () => {
  open();
  fillNewDish();
  check(/different sizes/);
  type(prices()[0], "45000");
  fireEvent.click(screen.getByRole("button", { name: "Add Size" }));
  type(prices()[1], "35000");
  type(storeInputs("Hiko 1")[2], "39000");
  await save();

  expect(api.createDish).toHaveBeenCalledExactlyOnceWith({
    name: "Hojicha",
    price: 0,
    category: "c2",
    note: "",
    image: "",
    hasSizeVariants: true,
    isAvailable: true,
    sizeVariants: [
      { size: "Medium", price: 45000, isDefault: true },
      { size: "Small", price: 35000, isDefault: false },
    ],
  });
  expect(api.saveDishStores).toHaveBeenCalledExactlyOnceWith({
    dishId: "d9",
    overlays: [
      { storeId: "s1", inherit: false, isAvailable: true, price: null, sizeVariants: [{ size: "Small", price: 39000 }] },
      inherited("s2"),
    ],
  });
});

test("an unchanged dish keeps its prices and those of the stores", async () => {
  queries.dishStores = { data: [overlay("s2", { price: 50000.25 })], isLoading: false };
  open(dish);
  await save();
  expect(api.updateDish).toHaveBeenCalledExactlyOnceWith(savedDish);
  expect(api.saveDishStores).toHaveBeenCalledExactlyOnceWith({
    dishId: "d1",
    overlays: [
      inherited("s1"),
      { storeId: "s2", inherit: false, isAvailable: true, price: 50000.25, sizeVariants: [] },
    ],
  });
  expect(enqueueSnackbar).toHaveBeenCalledWith("Dish updated successfully!", expect.objectContaining({ variant: "success" }));
});

test("an unchanged dish with sizes keeps its default size and all prices", async () => {
  queries.dishStores = {
    data: [overlay("s1", { isAvailable: false, sizeVariants: [{ size: "Extra Large", price: 65000 }] })],
    isLoading: false,
  };
  open(sizedDish);
  await save();
  expect(api.updateDish).toHaveBeenCalledExactlyOnceWith({
    ...savedDish,
    hasSizeVariants: true,
    sizeVariants: [
      { size: "Medium", price: 45000, isDefault: false },
      { size: "Extra Large", price: 60000.5, isDefault: true },
    ],
  });
  expect(api.saveDishStores).toHaveBeenCalledExactlyOnceWith({
    dishId: "d1",
    overlays: [
      {
        storeId: "s1",
        inherit: false,
        isAvailable: false,
        price: null,
        sizeVariants: [{ size: "Extra Large", price: 65000 }],
      },
      inherited("s2"),
    ],
  });
});

test("clears the note, the image and a store price", async () => {
  queries.dishStores = { data: [overlay("s1", { price: 50000 })], isLoading: false };
  open(dish);
  type(screen.getByPlaceholderText("Add any notes about the dish"), "");
  type(screen.getByPlaceholderText("Enter image URL"), "");
  type(storeInputs("Hiko 1")[1], "");
  await save();
  expect(api.updateDish).toHaveBeenCalledExactlyOnceWith({ ...savedDish, note: "", image: "" });
  expect(api.saveDishStores).toHaveBeenCalledWith({ dishId: "d1", overlays: [inherited("s1"), inherited("s2")] });
});

test("takes the default prices from the catalog, not from the list with store prices", async () => {
  queries.catalog = { data: dish, isLoading: false };
  render(modal({ ...dish, price: 99000 }));
  await save();
  expect(api.updateDish).toHaveBeenCalledExactlyOnceWith(savedDish);
});

test("there is always one default size, also after the default one is removed", async () => {
  open(sizedDish);
  const defaults = (): boolean[] => screen.getAllByRole<HTMLInputElement>("radio").map((radio) => radio.checked);
  expect(defaults()).toEqual([false, true]);
  fireEvent.click(screen.getAllByRole("radio")[0]);
  expect(defaults()).toEqual([true, false]);

  const card = screen.getAllByRole("radio")[0].closest<HTMLElement>(".rounded-lg");
  if (!card) throw new Error("No card");
  fireEvent.click(within(card).getByRole("button"));
  expect(defaults()).toEqual([true]);
  await save();
  expect(api.updateDish).toHaveBeenCalledWith(
    expect.objectContaining({ sizeVariants: [{ size: "Extra Large", price: 60000.5, isDefault: true }] })
  );
});

test("a dish without sizes any more only sends its own price", async () => {
  open({ ...sizedDish, price: 40000 });
  check(/different sizes/);
  await save();
  expect(api.updateDish).toHaveBeenCalledExactlyOnceWith({ ...savedDish, price: 40000 });
});

test("a manager saves only the active store", async () => {
  Object.assign(role, { isAdmin: false });
  queries.dishStore = { data: { exists: true, isAvailable: true, price: 47000, sizeVariants: [] }, isLoading: false };
  open(dish);
  expect(screen.getByText("Price at this store")).toBeTruthy();
  type(storeInputs("Hiko 1")[1], "48000");
  await save();
  expect(api.saveDishStores).not.toHaveBeenCalled();
  expect(api.upsertDishStore).toHaveBeenCalledExactlyOnceWith({
    dishId: "d1",
    inherit: false,
    isAvailable: true,
    price: 48000,
    sizeVariants: [],
  });
});

test("staff cannot see or save the prices of a store", async () => {
  Object.assign(role, { isAdmin: false, canManageStore: false });
  open(dish);
  expect(screen.queryByText(/Price at this store|Prices by store/)).toBeNull();
  await save();
  expect(api.updateDish).toHaveBeenCalledOnce();
  expect(api.saveDishStores).not.toHaveBeenCalled();
  expect(api.upsertDishStore).not.toHaveBeenCalled();
});

test("the Escape key closes the form", () => {
  open(dish);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(onClose).toHaveBeenCalledOnce();
});

test("stays open when saving fails", async () => {
  api.updateDish.mockReturnValue({ unwrap: () => Promise.reject({ status: 400, data: { message: "Invalid category id!" } }) });
  open(dish);
  await save();
  expect(api.saveDishStores).not.toHaveBeenCalled();
  expect(enqueueSnackbar).toHaveBeenCalledWith("Invalid category id!", expect.objectContaining({ variant: "error" }));
  expect(onClose).not.toHaveBeenCalled();
});

// From here on: rules that the form did not have before.

test("does not remove the settings of the stores when they could not be loaded", async () => {
  queries.dishStores = { data: undefined, isLoading: false, isError: true };
  open(dish);
  expect(screen.getByRole("alert").textContent).toMatch("Could not load the store settings");
  await save();
  expect(api.updateDish).toHaveBeenCalledOnce();
  expect(api.saveDishStores).not.toHaveBeenCalled();
});

test("a manager cannot remove the settings of the store either", async () => {
  Object.assign(role, { isAdmin: false });
  queries.dishStore = { data: undefined, isLoading: false, isError: true };
  open(dish);
  await save();
  expect(api.updateDish).toHaveBeenCalledOnce();
  expect(api.upsertDishStore).not.toHaveBeenCalled();
});

test("cannot save the prices of the list when the catalog dish is missing", async () => {
  queries.catalog = { data: undefined, isLoading: false, isError: true, error: { data: { message: "Dish not found!" } } };
  render(modal(dish));
  expect(screen.getByRole("alert").textContent).toBe("Dish not found!");
  await save();
  expect(api.updateDish).not.toHaveBeenCalled();
});

test("keeps what is typed while the dish and its stores load", async () => {
  queries.catalog = { data: undefined, isLoading: true };
  queries.dishStores = { data: undefined, isLoading: true };
  const { rerender } = render(modal({ ...dish, price: 99000 }));
  type(screen.getByPlaceholderText("Enter dish name"), "Iced latte");
  expect(screen.getByText("Loading stores...")).toBeTruthy();
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Update Dish" }).disabled).toBe(true);

  queries.catalog = { data: dish, isLoading: false };
  await act(async () => rerender(modal({ ...dish, price: 99000 })));
  queries.dishStores = { data: [overlay("s2", { price: 50000 })], isLoading: false };
  await act(async () => rerender(modal({ ...dish, price: 99000 })));
  await save();
  expect(api.updateDish).toHaveBeenCalledExactlyOnceWith({ ...savedDish, name: "Iced latte" });
  expect(api.saveDishStores).toHaveBeenCalledExactlyOnceWith({
    dishId: "d1",
    overlays: [inherited("s1"), { storeId: "s2", inherit: false, isAvailable: true, price: 50000, sizeVariants: [] }],
  });
});

test("keeps the typed sizes when the stores load later", async () => {
  queries.stores = { data: undefined, isLoading: true };
  const { rerender } = open();
  fillNewDish();
  check(/different sizes/);
  type(prices()[0], "45000");
  fireEvent.click(screen.getByRole("button", { name: "Add Size" }));
  type(prices()[1], "35000");

  queries.stores = { data: stores, isLoading: false };
  await act(async () => rerender(modal(null)));
  expect(prices().map((input) => (input as HTMLInputElement).value)).toEqual(["45000", "35000"]);
  type(storeInputs("Hiko 1")[1], "46000");
  await save();
  expect(api.createDish).toHaveBeenCalledWith(
    expect.objectContaining({
      sizeVariants: [
        { size: "Medium", price: 45000, isDefault: true },
        { size: "Small", price: 35000, isDefault: false },
      ],
    })
  );
  expect(api.saveDishStores).toHaveBeenCalledWith({
    dishId: "d9",
    overlays: [
      { storeId: "s1", inherit: false, isAvailable: true, price: null, sizeVariants: [{ size: "Medium", price: 46000 }] },
      inherited("s2"),
    ],
  });
});

test("does not add the dish again when only saving its stores failed", async () => {
  api.saveDishStores.mockReturnValueOnce({ unwrap: () => Promise.reject({ data: { message: "Try later" } }) });
  open();
  fillNewDish();
  type(screen.getByPlaceholderText("Enter selling price"), "45000");
  await save();
  expect(screen.getByRole("alert").textContent).toBe("Try later");
  await save();
  expect(api.createDish).toHaveBeenCalledOnce();
  expect(api.updateDish).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ dishId: "d9", name: "Hojicha" }));
  expect(api.saveDishStores).toHaveBeenCalledTimes(2);
  expect(onClose).toHaveBeenCalledOnce();
});

test("shows a size that is chosen twice, until the other one changes", async () => {
  open(sizedDish);
  const sizeSelects = (): HTMLElement[] => screen.getAllByRole("combobox").slice(1);
  type(sizeSelects()[1], "Medium");
  await save();
  expect(screen.getByText("This size is already in the list")).toBeTruthy();
  await act(async () => type(sizeSelects()[0], "Large"));
  expect(screen.queryByText("This size is already in the list")).toBeNull();
});

test("errors of prices that are hidden by the size choice do not count", async () => {
  open(dish);
  type(screen.getByPlaceholderText("Enter selling price"), "");
  type(storeInputs("Hiko 1")[1], "-1");
  await save();
  expect(screen.getByText("Enter a price")).toBeTruthy();
  expect(screen.getByText("Store prices must be non-negative")).toBeTruthy();
  expect(api.updateDish).not.toHaveBeenCalled();

  await act(async () => check(/different sizes/));
  type(prices()[0], "45000");
  await save();
  expect(api.updateDish).toHaveBeenCalledWith(expect.objectContaining({ price: 0, hasSizeVariants: true }));
});
