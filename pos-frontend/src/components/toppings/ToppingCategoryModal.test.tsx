// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { BoundFunctions, queries } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { RenameToppingCategoryForm } from "./ToppingCategoryForms";
import ToppingCategoryModal from "./ToppingCategoryModal";

const { createCategory, updateCategory, reorderCategories, deleteCategory, enqueueSnackbar } = vi.hoisted(() => ({
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  reorderCategories: vi.fn(),
  deleteCategory: vi.fn(),
  enqueueSnackbar: vi.fn(),
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/redux/api/endpoints/catalogEndpoints", () => ({
  useGetToppingCategoriesQuery: () => ({ data: categories, isLoading: false }),
  useCreateToppingCategoryMutation: () => [createCategory, { isLoading: false }],
  useUpdateToppingCategoryMutation: () => [updateCategory, { isLoading: false }],
  useReorderToppingCategoriesMutation: () => [reorderCategories, { isLoading: false }],
  useDeleteToppingCategoryMutation: () => [deleteCategory, { isLoading: false }],
}));

const categories = [
  { _id: "c1", name: "Pearls" },
  { _id: "c2", name: "Jelly" },
];
const NEW_NAME = "New category name";

const newName = (): HTMLInputElement => screen.getByPlaceholderText<HTMLInputElement>(NEW_NAME);

const row = (index: number): BoundFunctions<typeof queries> => within(screen.getAllByRole("listitem")[index]);

const type = (input: HTMLElement, value: string): void => {
  fireEvent.change(input, { target: { value } });
};

const click = async (button: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(button);
  });
};

beforeEach(() => {
  vi.resetAllMocks();
  for (const mutation of [createCategory, updateCategory, reorderCategories, deleteCategory]) {
    mutation.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  }
  render(<ToppingCategoryModal isOpen onClose={() => undefined} />);
});

afterEach(cleanup);

test("adds a category with a trimmed name, and empties the input", async () => {
  const add = screen.getByRole<HTMLButtonElement>("button", { name: "Add" });
  type(newName(), "  ");
  expect(add.disabled).toBe(true);
  type(newName(), " Cream ");
  await click(add);
  expect(createCategory).toHaveBeenCalledExactlyOnceWith({ name: "Cream" });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Topping category created", { variant: "success" });
  expect(newName().value).toBe("");
});

test("keeps the typed name when adding fails", async () => {
  createCategory.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Topping category already exists" } }) });
  type(newName(), "Pearls");
  await click(screen.getByRole("button", { name: "Add" }));
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Topping category already exists", { variant: "error" });
  expect(newName().value).toBe("Pearls");
});

test("renames a category", async () => {
  await click(row(1).getByTitle("Rename"));
  const input = row(1).getByRole<HTMLInputElement>("textbox");
  expect(input.value).toBe("Jelly");
  expect(document.activeElement).toBe(input);
  type(input, " Fruit jelly ");
  await click(row(1).getByTitle("Save"));
  expect(updateCategory).toHaveBeenCalledExactlyOnceWith({ categoryId: "c2", name: "Fruit jelly" });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Topping category updated", { variant: "success" });
  expect(row(1).queryByRole("textbox")).toBeNull();
});

test("does not rename to a blank name, and can cancel", async () => {
  await click(row(0).getByTitle("Rename"));
  type(row(0).getByRole("textbox"), "  ");
  await click(row(0).getByTitle("Save"));
  expect(updateCategory).not.toHaveBeenCalled();
  expect(row(0).getByText("Enter a category name")).toBeTruthy();
  await click(row(0).getByTitle("Cancel"));
  expect(row(0).getByText("Pearls")).toBeTruthy();
});

test("moves and deletes a category", async () => {
  await click(row(0).getByTitle("Move down"));
  expect(reorderCategories).toHaveBeenCalledExactlyOnceWith(["c2", "c1"]);

  await click(row(0).getByTitle("Delete"));
  const dialog = within(screen.getByRole("dialog", { name: "Delete category" }));
  await click(dialog.getByRole("button", { name: "Delete" }));
  expect(deleteCategory).toHaveBeenCalledExactlyOnceWith("c1");
});

test("a slow rename leaves the input of another category open", async () => {
  let finish = (): void => undefined;
  updateCategory.mockReturnValue({ unwrap: () => new Promise<void>((resolve) => (finish = resolve)) });
  await click(row(0).getByTitle("Rename"));
  await click(row(0).getByTitle("Save"));
  await click(row(1).getByTitle("Rename"));
  await act(async () => finish());
  expect(row(1).getByRole<HTMLInputElement>("textbox").value).toBe("Jelly");
});

test("a slow rename leaves the same category open when it is renamed again", async () => {
  let finish = (): void => undefined;
  updateCategory.mockReturnValue({ unwrap: () => new Promise<void>((resolve) => (finish = resolve)) });
  await click(row(0).getByTitle("Rename"));
  type(row(0).getByRole("textbox"), "Boba");
  await click(row(0).getByTitle("Save"));
  await click(row(0).getByTitle("Cancel"));
  await click(row(0).getByTitle("Rename"));
  type(row(0).getByRole("textbox"), "Black pearls");
  await act(async () => finish());
  expect(row(0).getByRole<HTMLInputElement>("textbox").value).toBe("Black pearls");
});

test("a new name from the server replaces the old one, but not typed text", async () => {
  const rename = (name: string): ReactElement => (
    <RenameToppingCategoryForm category={{ _id: "c1", name }} onClose={() => undefined} />
  );
  cleanup();
  const { rerender } = render(rename("Pearls"));
  const input = screen.getByRole<HTMLInputElement>("textbox");
  rerender(rename("Boba"));
  expect(input.value).toBe("Boba");
  type(input, "Black pearls");
  rerender(rename("Tapioca"));
  expect(input.value).toBe("Black pearls");
});
