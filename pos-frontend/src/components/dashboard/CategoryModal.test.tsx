// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import CategoryModal from "./CategoryModal";

const { createCategory, updateCategory, enqueueSnackbar } = vi.hoisted(() => ({
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  enqueueSnackbar: vi.fn(),
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/redux/api/endpoints/catalogEndpoints", () => ({
  useCreateCategoryMutation: () => [createCategory, { isLoading: false }],
  useUpdateCategoryMutation: () => [updateCategory, { isLoading: false }],
}));

const category = { _id: "category-1", name: "Tea", description: "Hot and iced", color: "#285430", isActive: false };
const setIsCategoryModalOpen = vi.fn();

const NAME = "Enter category name";
const DESCRIPTION = "Enter category description";

const type = (placeholder: string, value: string): void => {
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
};

const save = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

const openCreate = (): void => {
  render(<CategoryModal setIsCategoryModalOpen={setIsCategoryModalOpen} />);
};

const openEdit = (): void => {
  render(<CategoryModal setIsCategoryModalOpen={setIsCategoryModalOpen} editingCategory={category} />);
};

beforeEach(() => {
  vi.resetAllMocks();
  createCategory.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  updateCategory.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

afterEach(cleanup);

test("creates a category with trimmed text", async () => {
  openCreate();
  type(NAME, " Tea ");
  type(DESCRIPTION, " Hot and iced ");
  fireEvent.click(screen.getByTitle("Navy"));
  fireEvent.click(screen.getByRole("checkbox", { name: "Active Category" }));
  await save("Create Category");

  expect(createCategory).toHaveBeenCalledExactlyOnceWith({
    name: "Tea",
    description: "Hot and iced",
    color: "#1d2569",
    isActive: false,
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Category created successfully!", { variant: "success" });
  expect(setIsCategoryModalOpen).toHaveBeenCalledExactlyOnceWith(false);
});

test("sends every field when editing, and clears the description", async () => {
  openEdit();
  type(DESCRIPTION, "");
  await save("Update Category");
  expect(updateCategory).toHaveBeenCalledExactlyOnceWith({
    categoryId: "category-1",
    name: "Tea",
    description: "",
    color: "#285430",
    isActive: false,
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Category updated successfully!", { variant: "success" });
});

test("counts and previews what is typed", () => {
  openEdit();
  type(NAME, "Coffee");
  expect(screen.getByText("6/50 characters")).toBeTruthy();
  expect(screen.getByText("12/200 characters")).toBeTruthy();
  expect(screen.getByText("Coffee")).toBeTruthy();
  expect(screen.getByText("Green")).toBeTruthy();
  fireEvent.click(screen.getByTitle("Navy"));
  expect(screen.getByText("Navy")).toBeTruthy();
  expect(screen.getByText("#1d2569")).toBeTruthy();
});

test("refuses a name of one letter", async () => {
  openCreate();
  type(NAME, "T");
  await save("Create Category");
  expect(createCategory).not.toHaveBeenCalled();
  expect(screen.getByText("Category name must be at least 2 characters")).toBeTruthy();
});

test("keeps the form open when saving fails", async () => {
  updateCategory.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Category already exists!" } }) });
  openEdit();
  await save("Update Category");
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Category already exists!", { variant: "error" });
  expect(screen.getByRole("alert").textContent).toBe("Category already exists!");
  expect(setIsCategoryModalOpen).not.toHaveBeenCalled();
});
