// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import VendorModal from "./VendorModal";

const { addVendor, updateVendor, enqueueSnackbar } = vi.hoisted(() => ({
  addVendor: vi.fn(),
  updateVendor: vi.fn(),
  enqueueSnackbar: vi.fn(),
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/redux/api/endpoints", () => ({
  useAddVendorMutation: () => [addVendor],
  useUpdateVendorMutation: () => [updateVendor],
}));

const vendor = { _id: "vendor-1", name: "Tea House", phone: "0901234567", isActive: false };
const onClose = vi.fn();
const onSuccess = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  addVendor.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  updateVendor.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

afterEach(cleanup);

const nameInput = (): HTMLElement => screen.getByPlaceholderText("Enter vendor name");
const phoneInput = (): HTMLElement => screen.getByPlaceholderText("+84 123 456 789");

const type = (input: HTMLElement, value: string): void => {
  fireEvent.change(input, { target: { value } });
};

const save = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

const openCreate = (): void => {
  render(<VendorModal isOpen onClose={onClose} onSuccess={onSuccess} />);
};

const openEdit = (): void => {
  render(<VendorModal isOpen mode="edit" vendor={vendor} onClose={onClose} onSuccess={onSuccess} />);
};

test("creates a vendor with every field, as typed", async () => {
  openCreate();
  type(nameInput(), " Tea House ");
  type(phoneInput(), "0901234567");
  fireEvent.click(screen.getByRole("checkbox"));
  await save("Create Vendor");

  expect(addVendor).toHaveBeenCalledExactlyOnceWith({
    name: " Tea House ",
    phone: "0901234567",
    isActive: false,
  });
  expect(enqueueSnackbar).toHaveBeenCalledWith("Vendor created!", expect.objectContaining({ variant: "success" }));
  expect(onSuccess).toHaveBeenCalledOnce();
  expect(onClose).toHaveBeenCalledOnce();
});

test("leaves an empty phone out when creating", async () => {
  openCreate();
  type(nameInput(), "Tea House");
  await save("Create Vendor");
  expect(addVendor).toHaveBeenCalledExactlyOnceWith({ name: "Tea House", isActive: true });
});

test("sends every field when editing", async () => {
  openEdit();
  type(nameInput(), "Tea Garden");
  await save("Update Vendor");

  expect(updateVendor).toHaveBeenCalledExactlyOnceWith({
    vendorId: "vendor-1",
    name: "Tea Garden",
    phone: "0901234567",
    isActive: false,
  });
  expect(enqueueSnackbar).toHaveBeenCalledWith("Vendor updated!", expect.objectContaining({ variant: "success" }));
});

test("clears the phone when editing", async () => {
  openEdit();
  type(phoneInput(), "");
  await save("Update Vendor");
  expect(updateVendor).toHaveBeenCalledExactlyOnceWith({
    vendorId: "vendor-1",
    name: "Tea House",
    phone: "",
    isActive: false,
  });
});

test("keeps the form open and shows why saving failed", async () => {
  updateVendor.mockReturnValue({
    unwrap: () => Promise.reject({ status: 400, data: { message: "Vendor is locked" } }),
  });
  openEdit();
  await save("Update Vendor");

  expect(screen.getByText("Vendor is locked")).toBeTruthy();
  expect(enqueueSnackbar).toHaveBeenCalledWith("Vendor is locked", expect.objectContaining({ variant: "error" }));
  expect(onClose).not.toHaveBeenCalled();
  expect(onSuccess).not.toHaveBeenCalled();
});

test("previews what is typed", () => {
  openEdit();
  type(nameInput(), "Tea Garden");
  expect(screen.getByRole("heading", { name: "Tea Garden" })).toBeTruthy();
  expect(screen.getByText("Inactive")).toBeTruthy();
});

test("only shows the vendor in view mode", () => {
  render(<VendorModal isOpen mode="view" vendor={vendor} onClose={onClose} />);
  expect(screen.getByRole("dialog", { name: "View Vendor" })).toBeTruthy();
  expect(nameInput().matches(":disabled")).toBe(true);
  expect(screen.queryByRole("button", { name: /Vendor|Cancel/ })).toBeNull();
});
