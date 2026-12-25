// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import SupplierModal from "./SupplierModal";

const { createSupplier, updateSupplier, enqueueSnackbar } = vi.hoisted(() => ({
  createSupplier: vi.fn(),
  updateSupplier: vi.fn(),
  enqueueSnackbar: vi.fn(),
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/redux/api/endpoints", () => ({
  useCreateSupplierMutation: () => [createSupplier],
  useUpdateSupplierMutation: () => [updateSupplier],
}));

const details = {
  name: "Matcha supplier",
  code: "MATCHA-1",
  email: "matcha@example.com",
  phone: "0912345678",
  address: "1 Le Loi",
  taxId: "123",
  notes: "Delivers on Monday",
};
const supplier = { _id: "supplier-1", ...details, isActive: false };

const PLACEHOLDERS = {
  name: "Enter supplier name",
  code: "SUPPLIER-001",
  email: "supplier@example.com",
  phone: "+84 123 456 789",
  address: "Enter supplier address",
  taxId: "Enter tax identification number",
  notes: "Additional notes about the supplier",
};

const onClose = vi.fn();

const fill = (values: Partial<typeof details>): void => {
  for (const [name, value] of Object.entries(values)) {
    const input = screen.getByPlaceholderText(PLACEHOLDERS[name as keyof typeof details]);
    fireEvent.change(input, { target: { value } });
  }
};

const save = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

const openCreate = (): void => {
  render(<SupplierModal isOpen onClose={onClose} />);
};

const openEdit = (): void => {
  render(<SupplierModal isOpen mode="edit" supplier={supplier} onClose={onClose} />);
};

beforeEach(() => {
  vi.resetAllMocks();
  createSupplier.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  updateSupplier.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

afterEach(cleanup);

test("creates a supplier with every field, as typed", async () => {
  openCreate();
  fill({ ...details, name: " Matcha supplier " });
  fireEvent.click(screen.getByRole("checkbox"));
  await save("Create Supplier");

  expect(createSupplier).toHaveBeenCalledExactlyOnceWith({ ...details, name: " Matcha supplier ", isActive: false });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Supplier created successfully!", { variant: "success" });
  expect(onClose).toHaveBeenCalledOnce();
});

test("leaves empty fields out when creating", async () => {
  openCreate();
  fill({ name: "Matcha supplier" });
  await save("Create Supplier");
  expect(createSupplier).toHaveBeenCalledExactlyOnceWith({ name: "Matcha supplier", isActive: true });
});

test("sends every field when editing", async () => {
  openEdit();
  fill({ name: "Tea supplier" });
  await save("Update Supplier");

  expect(updateSupplier).toHaveBeenCalledExactlyOnceWith({
    id: "supplier-1",
    ...details,
    name: "Tea supplier",
    isActive: false,
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Supplier updated successfully!", { variant: "success" });
});

test("clears every optional field when editing", async () => {
  const cleared = { code: "", email: "", phone: "", address: "", taxId: "", notes: "" };
  openEdit();
  fill(cleared);
  await save("Update Supplier");
  expect(updateSupplier).toHaveBeenCalledExactlyOnceWith({
    id: "supplier-1",
    name: "Matcha supplier",
    ...cleared,
    isActive: false,
  });
});

test("refuses a name of one letter", async () => {
  openCreate();
  fill({ name: "M" });
  await save("Create Supplier");
  expect(screen.getByText("Supplier name must be at least 2 characters")).toBeTruthy();
  expect(createSupplier).not.toHaveBeenCalled();
});

test("asks for a name instead of saving", async () => {
  openCreate();
  await save("Create Supplier");
  expect(screen.getByText("Supplier name is required")).toBeTruthy();
  expect(createSupplier).not.toHaveBeenCalled();
});

test("keeps the form open and shows why saving failed", async () => {
  updateSupplier.mockReturnValue({
    unwrap: () => Promise.reject({ status: 400, data: { message: "Supplier with this code already exists" } }),
  });
  openEdit();
  await save("Update Supplier");

  expect(screen.getByText("Supplier with this code already exists")).toBeTruthy();
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Supplier with this code already exists", { variant: "error" });
  expect(onClose).not.toHaveBeenCalled();
});

test("a save that fails after closing does not touch the next supplier", async () => {
  let fail = (): void => undefined;
  updateSupplier.mockReturnValue({
    unwrap: () =>
      new Promise((_resolve, reject) => {
        fail = () => reject({ status: 400, data: { message: "Supplier with this code already exists" } });
      }),
  });
  const sheet = (isOpen: boolean, name: string): ReactElement => (
    <SupplierModal isOpen={isOpen} mode="edit" supplier={{ ...supplier, name }} onClose={onClose} />
  );
  const { rerender } = render(sheet(true, "Matcha supplier"));
  await save("Update Supplier");
  rerender(sheet(false, "Matcha supplier"));
  rerender(sheet(true, "Tea supplier"));
  await act(async () => fail());

  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Supplier with this code already exists", { variant: "error" });
  expect(screen.queryByRole("alert")).toBeNull();
  expect(onClose).not.toHaveBeenCalled();
});

test("previews what is typed", () => {
  openEdit();
  fill({ name: "Tea supplier", address: "2 Le Loi" });
  expect(screen.getByRole("heading", { name: "Tea supplier" })).toBeTruthy();
  expect(screen.getByText("2 Le Loi")).toBeTruthy();
  expect(screen.getByText("Inactive")).toBeTruthy();
});

test("only shows the supplier in view mode", () => {
  render(<SupplierModal isOpen mode="view" supplier={supplier} onClose={onClose} />);
  expect(screen.getByRole("dialog", { name: "View Supplier" })).toBeTruthy();
  expect(screen.getByPlaceholderText(PLACEHOLDERS.name).matches(":disabled")).toBe(true);
  expect(screen.queryByRole("button", { name: /Supplier|Cancel/ })).toBeNull();
});
