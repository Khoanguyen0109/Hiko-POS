// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import MemberModal from "./MemberModal";

const { createMember, updateMember, enqueueSnackbar } = vi.hoisted(() => ({
  createMember: vi.fn(),
  updateMember: vi.fn(),
  enqueueSnackbar: vi.fn(),
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/redux/api/endpoints", () => ({
  useCreateMemberMutation: () => [createMember, { isLoading: false }],
  useUpdateMemberMutation: () => [updateMember, { isLoading: false }],
}));

const member = {
  _id: "m1",
  name: "Lan",
  email: "lan@example.com",
  phone: "0900000001",
  role: "Store manager" as const,
  salary: 5000000,
  isActive: true,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};
const onClose = vi.fn();

const NAME = "Enter full name";
const EMAIL = "Enter email address (optional)";
const PHONE = "Enter phone number (10 digits)";
const PASSWORD = "Enter password (min 6 characters)";
const SALARY = "Enter salary amount";

const type = (placeholder: string, value: string): void => {
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
};

const save = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

const openCreate = (): void => {
  render(<MemberModal isOpen mode="create" onClose={onClose} />);
};

const openEdit = (changes: Partial<typeof member> = {}): void => {
  render(<MemberModal isOpen mode="edit" member={{ ...member, ...changes }} onClose={onClose} />);
};

beforeEach(() => {
  vi.resetAllMocks();
  createMember.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  updateMember.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

afterEach(cleanup);

test("creates a member with trimmed values and a lower-case email", async () => {
  openCreate();
  type(NAME, " Lan ");
  type(EMAIL, "Lan@Example.com");
  type(PHONE, " 0900000001 ");
  type(PASSWORD, " secret ");
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "Admin" } });
  type(SALARY, "5000000");
  await save("Create Member");

  expect(createMember).toHaveBeenCalledExactlyOnceWith({
    name: "Lan",
    email: "lan@example.com",
    phone: "0900000001",
    password: " secret ",
    role: "Admin",
    salary: 5000000,
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Member created successfully!", { variant: "success" });
  expect(onClose).toHaveBeenCalledOnce();
});

test("a new member is a user without salary", async () => {
  openCreate();
  type(NAME, "Lan");
  type(EMAIL, "lan@example.com");
  type(PHONE, "0900000001");
  type(PASSWORD, "secret");
  await save("Create Member");
  expect(createMember).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ role: "User", salary: 0 }));
});

test("creates a member without an email", async () => {
  openCreate();
  type(NAME, "Lan");
  type(PHONE, "0900000001");
  type(PASSWORD, "secret");
  await save("Create Member");
  expect(createMember).toHaveBeenCalledExactlyOnceWith({
    name: "Lan",
    phone: "0900000001",
    password: "secret",
    role: "User",
    salary: 0,
  });
});

test("sends only what changed when editing", async () => {
  openEdit();
  type(NAME, "Lan Anh");
  type(SALARY, "6000000");
  await save("Update Member");

  expect(updateMember).toHaveBeenCalledExactlyOnceWith({ id: "m1", name: "Lan Anh", salary: 6000000 });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Member updated successfully!", { variant: "success" });
  expect(onClose).toHaveBeenCalledOnce();
});

test("clears the email and the salary when editing", async () => {
  openEdit();
  type(EMAIL, "");
  type(SALARY, "");
  await save("Update Member");
  expect(updateMember).toHaveBeenCalledExactlyOnceWith({ id: "m1", email: "", salary: 0 });
});

test("does not save without changes", async () => {
  openEdit();
  await save("Update Member");
  expect(updateMember).not.toHaveBeenCalled();
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("No changes detected", { variant: "info" });
  expect(onClose).not.toHaveBeenCalled();
});

test("asks for a password only when creating, and explains the role", () => {
  openEdit();
  expect(screen.queryByPlaceholderText(PASSWORD)).toBeNull();
  expect(screen.getByText("Store manager: Full access to assigned stores")).toBeTruthy();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "User" } });
  expect(screen.getByText("User: Basic access to orders and menu")).toBeTruthy();
  cleanup();

  openCreate();
  expect(screen.getByPlaceholderText(PASSWORD).getAttribute("type")).toBe("password");
});

test("does not let the browser fill in the login of the admin", () => {
  openCreate();
  expect(screen.getByPlaceholderText(PHONE).getAttribute("autocomplete")).toBe("off");
  expect(screen.getByPlaceholderText(PASSWORD).getAttribute("autocomplete")).toBe("new-password");
});

test("shows each broken rule at its field", async () => {
  openCreate();
  await save("Create Member");
  for (const message of ["Name is required", "Phone number is required", "Password is required"]) {
    expect(screen.getByText(message)).toBeTruthy();
  }
  expect(createMember).not.toHaveBeenCalled();
});

test("keeps the form open when saving fails", async () => {
  updateMember.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Cannot assign admin role!" } }) });
  openEdit();
  type(NAME, "Lan Anh");
  await save("Update Member");
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Cannot assign admin role!", { variant: "error" });
  expect(screen.getByRole("alert").textContent).toBe("Cannot assign admin role!");
  expect(onClose).not.toHaveBeenCalled();
});
