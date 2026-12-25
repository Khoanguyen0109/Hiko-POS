// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import Toppings from "./Toppings";

const { api, queries, role, enqueueSnackbar } = vi.hoisted(() => ({
  api: {
    createTopping: vi.fn(),
    updateTopping: vi.fn(),
    deleteTopping: vi.fn(),
    toggleAvailability: vi.fn(),
    saveToppingStores: vi.fn(),
    upsertToppingStore: vi.fn(),
  },
  queries: { toppings: {}, categories: {}, stores: {}, toppingStores: {}, toppingStore: {} } as Record<string, object>,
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
vi.mock("@/components/toppings/ToppingRecipeModal", () => ({ default: () => null }));
vi.mock("@/components/toppings/ToppingCategoryModal", () => ({ default: () => null }));
vi.mock("@/redux/api/endpoints/catalogEndpoints", () => ({
  useGetToppingsQuery: () => queries.toppings,
  useGetToppingCategoriesQuery: () => queries.categories,
  useGetToppingStoresQuery: (_id: string, { skip }: { skip: boolean }) => (skip ? {} : queries.toppingStores),
  useGetToppingStoreQuery: (_id: string, { skip }: { skip: boolean }) => (skip ? {} : queries.toppingStore),
  useCreateToppingMutation: () => [api.createTopping, { isLoading: false }],
  useUpdateToppingMutation: () => [api.updateTopping, { isLoading: false }],
  useDeleteToppingMutation: () => [api.deleteTopping, { isLoading: false }],
  useToggleToppingAvailabilityMutation: () => [api.toggleAvailability, { isLoading: false }],
  useSaveToppingStoresMutation: () => [api.saveToppingStores, { isLoading: false }],
  useUpsertToppingStoreMutation: () => [api.upsertToppingStore, { isLoading: false }],
}));
vi.mock("@/redux/api/endpoints/peopleEndpoints", () => ({
  useGetAllStoresQuery: (_: undefined, { skip }: { skip: boolean }) => (skip ? {} : queries.stores),
}));

/** The list has the price of the active store; `catalogPrice` is the shared one. */
const topping = {
  _id: "t1",
  name: "Pearls",
  description: "Black",
  price: 12000,
  catalogPrice: 10000,
  category: "Matcha",
  isAvailable: true,
};
const saved = { toppingId: "t1", name: "Pearls", description: "Black", price: 10000, category: "Matcha" };
const failure = (message: string): object => ({ unwrap: () => Promise.reject({ data: { message } }) });

const click = async (button: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(button);
  });
};
const type = (input: HTMLElement, value: string): void => {
  fireEvent.change(input, { target: { value } });
};
const openNew = async (): Promise<void> => {
  render(<Toppings />);
  await click(screen.getByRole("button", { name: "Add Topping" }));
};
const openEdit = async (): Promise<void> => {
  render(<Toppings />);
  // The toggle, recipe, edit and delete buttons of the card.
  const card = screen.getByText("Pearls").closest(".rounded-lg") as HTMLElement;
  await click(within(card).getAllByRole("button")[2]);
};
const dialog = (): HTMLElement => screen.getByRole("dialog");
/** By the start of its label, which the old form did not connect to the input. */
const field = (label: string): HTMLInputElement => {
  const labels = Array.from(dialog().querySelectorAll("label"));
  const found = labels.find(({ textContent }) => textContent?.startsWith(label));
  const input = found?.parentElement?.querySelector("input, select, textarea");
  if (!input) throw new Error(`No field ${label}`);
  return input as HTMLInputElement;
};
const store = (name: string): { price: HTMLElement; isSold: HTMLInputElement } => {
  const row = within(dialog()).getByText(name).closest(".bg-surface-input") as HTMLElement;
  return { price: within(row).getByRole("spinbutton"), isSold: within(row).getByRole("checkbox") };
};
const submit = async (name: string): Promise<void> => click(within(dialog()).getByRole("button", { name }));

beforeEach(() => {
  vi.resetAllMocks();
  Object.assign(role, { isAdmin: true, canManageStore: true });
  Object.assign(queries, {
    toppings: { data: [topping], isLoading: false },
    categories: { data: [{ _id: "c1", name: "Kem" }, { _id: "c2", name: "Matcha" }] },
    stores: { data: stores, isLoading: false },
    toppingStores: {
      data: [
        { storeId: "s1", isAvailable: true, price: 12000 },
        { storeId: "s2", isAvailable: true, price: null },
      ],
      isLoading: false,
    },
    toppingStore: { data: { exists: true, isAvailable: true, price: 12000 }, isLoading: false },
  });
  for (const mutation of Object.values(api)) mutation.mockReturnValue({ unwrap: () => Promise.resolve({ _id: "t9" }) });
});

afterEach(cleanup);

test("adds a topping in the first category", async () => {
  await openNew();
  expect(field("Category").value).toBe("Kem");
  type(field("Name"), "  Jelly ");
  type(field("Description"), " Soft ");
  type(field("Price"), "7500.5");
  await submit("Create");
  expect(api.createTopping).toHaveBeenCalledExactlyOnceWith({
    name: "Jelly",
    description: "Soft",
    price: 7500.5,
    category: "Kem",
  });
  expect(api.saveToppingStores).toHaveBeenCalledExactlyOnceWith({
    toppingId: "t9",
    overlays: [
      { storeId: "s1", inherit: true },
      { storeId: "s2", inherit: true },
    ],
  });
  expect(enqueueSnackbar).toHaveBeenCalledWith("Topping created successfully!", expect.objectContaining({ variant: "success" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("edits the catalog price, not the one of the active store", async () => {
  await openEdit();
  expect(field("Price").value).toBe("10000");
  expect(within(dialog()).queryByText("Closed")).toBeNull();
  await submit("Update");
  expect(api.updateTopping).toHaveBeenCalledExactlyOnceWith(saved);
  expect(api.saveToppingStores).toHaveBeenCalledExactlyOnceWith({
    toppingId: "t1",
    overlays: [
      { storeId: "s1", inherit: false, isAvailable: true, price: 12000 },
      { storeId: "s2", inherit: true },
    ],
  });
});

test("saves store prices, where zero is a price", async () => {
  await openEdit();
  type(store("Hiko 1").price, "");
  await click(store("Hiko 1").isSold);
  type(store("Hiko 2").price, "0");
  await submit("Update");
  expect(api.saveToppingStores).toHaveBeenCalledExactlyOnceWith({
    toppingId: "t1",
    overlays: [
      { storeId: "s1", inherit: false, isAvailable: false, price: null },
      { storeId: "s2", inherit: false, isAvailable: true, price: 0 },
    ],
  });
});

test("a manager only changes the active store", async () => {
  Object.assign(role, { isAdmin: false });
  await openEdit();
  expect(within(dialog()).getByText("Price at this store")).toBeTruthy();
  expect(within(dialog()).queryByText("Hiko 2")).toBeNull();
  type(store("Hiko 1").price, "13000");
  await submit("Update");
  expect(api.upsertToppingStore).toHaveBeenCalledExactlyOnceWith({
    toppingId: "t1",
    inherit: false,
    isAvailable: true,
    price: 13000,
  });
  expect(api.saveToppingStores).not.toHaveBeenCalled();
});

test("without store rights only the topping is saved", async () => {
  Object.assign(role, { isAdmin: false, canManageStore: false });
  await openEdit();
  expect(within(dialog()).queryByRole("checkbox")).toBeNull();
  await submit("Update");
  expect(api.updateTopping).toHaveBeenCalledExactlyOnceWith(saved);
  expect(api.upsertToppingStore).not.toHaveBeenCalled();
  expect(api.saveToppingStores).not.toHaveBeenCalled();
});

test("keeps a category that is no longer in the list", async () => {
  Object.assign(queries, { toppings: { data: [{ ...topping, category: "Old" }] } });
  await openEdit();
  expect(field("Category").value).toBe("Old");
  await submit("Update");
  expect(api.updateTopping).toHaveBeenCalledExactlyOnceWith({ ...saved, category: "Old" });
});

test("offers the default categories when they cannot be loaded", async () => {
  Object.assign(queries, { categories: { error: { status: 500 } } });
  await openNew();
  expect(Array.from(field("Category").querySelectorAll("option"), ({ value }) => value)).toEqual(["Kem", "Matcha"]);
});

test("stays open with the typed values when saving fails", async () => {
  api.updateTopping.mockReturnValue(failure("Topping with this name already exists"));
  await openEdit();
  type(field("Name"), "Jelly");
  await submit("Update");
  expect(enqueueSnackbar).toHaveBeenCalledWith(
    "Topping with this name already exists",
    expect.objectContaining({ variant: "error" })
  );
  expect(api.saveToppingStores).not.toHaveBeenCalled();
  expect(field("Name").value).toBe("Jelly");
});

test("toggles and deletes from the list", async () => {
  render(<Toppings />);
  const card = screen.getByText("Pearls").closest(".rounded-lg") as HTMLElement;
  await click(within(card).getAllByRole("button")[0]);
  expect(api.toggleAvailability).toHaveBeenCalledExactlyOnceWith("t1");
  await click(within(card).getAllByRole("button")[3]);
  await click(within(dialog()).getByRole("button", { name: "Delete" }));
  expect(api.deleteTopping).toHaveBeenCalledExactlyOnceWith("t1");
});

// From here on: rules that the form did not have before.

test("shows errors under the fields", async () => {
  await openNew();
  await submit("Create");
  expect(within(dialog()).getByText("Enter a name")).toBeTruthy();
  expect(within(dialog()).getByText("Enter a price")).toBeTruthy();
  type(store("Hiko 1").price, "-5");
  type(field("Name"), "Jelly");
  type(field("Price"), "5000");
  await submit("Create");
  expect(within(dialog()).getByText("Store prices must be non-negative")).toBeTruthy();
  expect(api.createTopping).not.toHaveBeenCalled();
});

test("cannot save before the store settings are loaded, and never removes unknown ones", async () => {
  Object.assign(queries, { toppingStores: { isLoading: true } });
  await openEdit();
  expect(within(dialog()).getByRole<HTMLButtonElement>("button", { name: "Update" }).disabled).toBe(true);
  cleanup();

  Object.assign(queries, { toppingStores: { isLoading: false, isError: true } });
  await openEdit();
  expect(within(dialog()).getByText(/Could not load the store settings/)).toBeTruthy();
  await submit("Update");
  expect(api.updateTopping).toHaveBeenCalledOnce();
  expect(api.saveToppingStores).not.toHaveBeenCalled();
});

test("a retry after a failure in the stores does not add the topping again", async () => {
  api.saveToppingStores.mockReturnValueOnce(failure("Offline"));
  await openNew();
  type(field("Name"), "Jelly");
  type(field("Price"), "5000");
  await submit("Create");
  await submit("Create");
  expect(api.createTopping).toHaveBeenCalledOnce();
  expect(api.updateTopping).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ toppingId: "t9", name: "Jelly" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("chooses the first category when the list loads later", async () => {
  Object.assign(queries, { categories: { data: undefined } });
  const view = render(<Toppings />);
  await click(screen.getByRole("button", { name: "Add Topping" }));
  type(field("Name"), "Jelly");
  Object.assign(queries, { categories: { data: [{ _id: "c1", name: "Kem" }] } });
  await act(async () => view.rerender(<Toppings />));
  expect(field("Category").value).toBe("Kem");
  expect(field("Name").value).toBe("Jelly");
});
