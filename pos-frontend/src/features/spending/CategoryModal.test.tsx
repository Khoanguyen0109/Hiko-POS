// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import CategoryModal from "./CategoryModal";

const { addCategory, updateCategory, enqueueSnackbar } = vi.hoisted(() => ({
  addCategory: vi.fn(),
  updateCategory: vi.fn(),
  enqueueSnackbar: vi.fn(),
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/redux/api/endpoints", () => ({
  useAddSpendingCategoryMutation: () => [addCategory],
  useUpdateSpendingCategoryMutation: () => [updateCategory],
}));

const category = { _id: "category-1", name: "Rent", description: "Monthly", color: "#10B981", isActive: false };
const onClose = vi.fn();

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
  render(<CategoryModal isOpen onClose={onClose} />);
};

const openEdit = (): void => {
  render(<CategoryModal isOpen mode="edit" category={category} onClose={onClose} />);
};

beforeEach(() => {
  vi.resetAllMocks();
  addCategory.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  updateCategory.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

afterEach(cleanup);

test("creates a category with every field, as typed", async () => {
  openCreate();
  type(NAME, " Rent ");
  type(DESCRIPTION, "Monthly");
  fireEvent.click(screen.getByTitle("#EF4444"));
  fireEvent.click(screen.getByRole("checkbox"));
  await save("Create Category");

  expect(addCategory).toHaveBeenCalledExactlyOnceWith({
    name: " Rent ",
    description: "Monthly",
    color: "#EF4444",
    isActive: false,
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Category created!", { variant: "success" });
  expect(onClose).toHaveBeenCalledOnce();
});

test("leaves an empty description out when creating, and needs a name", async () => {
  openCreate();
  await save("Create Category");
  expect(screen.getByText("Enter a category name")).toBeTruthy();
  expect(addCategory).not.toHaveBeenCalled();
  type(NAME, "Rent");
  await save("Create Category");
  expect(addCategory).toHaveBeenCalledExactlyOnceWith({ name: "Rent", color: "#3B82F6", isActive: true });
});

test("sends every field when editing, and clears the description", async () => {
  openEdit();
  type(DESCRIPTION, "");
  await save("Update Category");
  expect(updateCategory).toHaveBeenCalledExactlyOnceWith({
    categoryId: "category-1",
    name: "Rent",
    description: "",
    color: "#10B981",
    isActive: false,
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Category updated!", { variant: "success" });
});

test("takes a custom color, and previews what is typed", async () => {
  openEdit();
  const customColor = document.querySelector<HTMLInputElement>('input[type="color"]');
  if (!customColor) throw new Error("No color input");
  expect(customColor.value).toBe("#10b981");
  fireEvent.change(customColor, { target: { value: "#123456" } });
  type(NAME, "Power");
  expect(screen.getByText("#123456")).toBeTruthy();
  expect(screen.getByText("Power")).toBeTruthy();
  expect(screen.getByText("Inactive")).toBeTruthy();
  await save("Update Category");
  expect(updateCategory).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: "Power", color: "#123456" }));
});

test("keeps the form open and shows why saving failed", async () => {
  updateCategory.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Category name already exists" } }) });
  openEdit();
  await save("Update Category");
  expect(screen.getByText("Category name already exists")).toBeTruthy();
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Category name already exists", { variant: "error" });
  expect(onClose).not.toHaveBeenCalled();
});

test("only shows the category in view mode", () => {
  render(<CategoryModal isOpen mode="view" category={category} onClose={onClose} />);
  expect(screen.getByRole("dialog", { name: "View Category" })).toBeTruthy();
  expect(screen.getByPlaceholderText(NAME).matches(":disabled")).toBe(true);
  expect(screen.queryByTitle("#EF4444")).toBeNull();
  expect(document.querySelector('input[type="color"]')).toBeNull();
  expect(screen.queryByRole("button", { name: /Category|Cancel/ })).toBeNull();
});
