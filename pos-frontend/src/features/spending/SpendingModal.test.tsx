// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps, ReactElement } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { makePartial } from "@/shared/ui/form/partialInput.testUtils";
import SpendingModal from "./SpendingModal";

const { addSpending, updateSpending, enqueueSnackbar } = vi.hoisted(() => ({
  addSpending: vi.fn(),
  updateSpending: vi.fn(),
  enqueueSnackbar: vi.fn(),
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/redux/api/endpoints", () => ({
  useAddSpendingMutation: () => [addSpending],
  useUpdateSpendingMutation: () => [updateSpending],
}));

const categories = [{ _id: "category-1", name: "Supplies", color: "#10B981", isActive: true }];
const vendors = [{ _id: "vendor-1", name: "Tea House", isActive: true }];
const spending = {
  _id: "spending-1",
  title: "Matcha",
  amount: 125000.5,
  currency: "VND",
  category: categories[0],
  vendor: vendors[0],
  vendorName: "Tea House",
  paymentStatus: "paid" as const,
  paymentMethod: "bank_transfer" as const,
  paymentDate: "2026-12-20T00:00:00.000Z",
  paymentReference: "TX1",
  receiptNumber: "R1",
};
const onClose = vi.fn();

const PLACEHOLDERS = {
  title: "Enter expense title",
  amount: "0.00",
  vendorName: "Enter vendor name",
  paymentReference: "Transaction ID, Check number, etc.",
  receiptNumber: "Receipt or invoice number",
};

const input = (name: string): HTMLInputElement => {
  const element = document.querySelector<HTMLInputElement>(`[name="${name}"]`);
  if (!element) throw new Error(`No input ${name}`);
  return element;
};

const type = (name: string, value: string): void => {
  fireEvent.change(input(name), { target: { value } });
};

const save = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

const modal = (props: Partial<ComponentProps<typeof SpendingModal>>): ReactElement => (
  <SpendingModal isOpen onClose={onClose} categories={categories} vendors={vendors} {...props} />
);

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  // Already December 26 in Vietnam.
  vi.setSystemTime(new Date("2026-12-25T18:00:00Z"));
  addSpending.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  updateSpending.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("creates an expense for today without its empty fields", async () => {
  render(modal({}));
  type("title", "Matcha");
  type("amount", "125000.5");
  type("category", "category-1");
  await save("Create Expense");

  expect(addSpending).toHaveBeenCalledExactlyOnceWith({
    title: "Matcha",
    amount: 125000.5,
    currency: "VND",
    category: "category-1",
    paymentStatus: "pending",
    paymentMethod: "cash",
    paymentDate: "2026-12-26T00:00:00.000Z",
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Spending record created!", { variant: "success" });
  expect(onClose).toHaveBeenCalledOnce();
});

test("creates an expense with every field", async () => {
  render(modal({}));
  const values = {
    title: " Matcha ",
    category: "category-1",
    vendor: "vendor-1",
    vendorName: "Tea House",
    paymentStatus: "paid",
    paymentMethod: "check",
    paymentReference: "TX1",
    receiptNumber: "R1",
  };
  for (const [name, value] of Object.entries(values)) type(name, value);
  type("amount", "10");
  type("paymentDate", "2026-12-20");
  await save("Create Expense");
  expect(addSpending).toHaveBeenCalledExactlyOnceWith({
    ...values,
    amount: 10,
    currency: "VND",
    paymentDate: "2026-12-20T00:00:00.000Z",
  });
});

test("refuses a partly erased payment date instead of clearing it", async () => {
  render(modal({ mode: "edit", spending }));
  makePartial(input("paymentDate"));
  await save("Update Expense");
  expect(updateSpending).not.toHaveBeenCalled();
  expect(screen.getByText("Enter a valid date")).toBeTruthy();
});

test("sends every field when editing", async () => {
  render(modal({ mode: "edit", spending }));
  type("title", "Sencha");
  await save("Update Expense");
  expect(updateSpending).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      spendingId: "spending-1",
      title: "Sencha",
      amount: 125000.5,
      currency: "VND",
      category: "category-1",
      vendor: "vendor-1",
      vendorName: "Tea House",
      paymentStatus: "paid",
      paymentMethod: "bank_transfer",
      paymentDate: "2026-12-20T00:00:00.000Z",
      paymentReference: "TX1",
      receiptNumber: "R1",
    })
  );
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Spending record updated!", { variant: "success" });
});

test("clears every optional field when editing", async () => {
  render(modal({ mode: "edit", spending }));
  for (const name of ["vendor", "vendorName", "paymentDate", "paymentReference", "receiptNumber"]) type(name, "");
  await save("Update Expense");
  expect(updateSpending).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      vendor: null,
      vendorName: "",
      paymentDate: null,
      paymentReference: "",
      receiptNumber: "",
    })
  );
});

test("a new expense starts with today, also when the page stays open past midnight", () => {
  const { rerender } = render(modal({}));
  expect(input("paymentDate").value).toBe("2026-12-26");
  rerender(modal({ isOpen: false }));
  vi.setSystemTime(new Date("2026-12-26T17:00:00Z"));
  rerender(modal({}));
  expect(input("paymentDate").value).toBe("2026-12-27");
});

test("midnight does not empty a form that is being filled in", () => {
  const { rerender } = render(modal({}));
  type("title", "Matcha");
  vi.setSystemTime(new Date("2026-12-26T17:00:00Z"));
  rerender(modal({}));
  expect(input("title").value).toBe("Matcha");
});

test("a new expense starts empty after another one was viewed", () => {
  const { rerender } = render(modal({ mode: "edit", spending }));
  type("title", "Typed");
  rerender(modal({ isOpen: false }));
  rerender(modal({}));
  expect(input("title").value).toBe("");
  expect(input("vendor").value).toBe("");
  expect(input("paymentDate").value).toBe("2026-12-26");
});

test("shows each broken rule at its field", async () => {
  render(modal({}));
  await save("Create Expense");
  for (const message of ["Enter a title", "Enter an amount", "Select a category"]) {
    expect(screen.getByText(message)).toBeTruthy();
  }
  expect(addSpending).not.toHaveBeenCalled();
});

test("keeps the form open and shows why saving failed", async () => {
  updateSpending.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Vendor not found" } }) });
  render(modal({ mode: "edit", spending }));
  await save("Update Expense");
  expect(screen.getByText("Vendor not found")).toBeTruthy();
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Vendor not found", { variant: "error" });
  expect(onClose).not.toHaveBeenCalled();
});

test("only shows the expense and its total in view mode", () => {
  render(modal({ mode: "view", spending }));
  expect(screen.getByRole("dialog", { name: "View Expense" })).toBeTruthy();
  for (const placeholder of Object.values(PLACEHOLDERS)) {
    expect(screen.getByPlaceholderText(placeholder).matches(":disabled")).toBe(true);
  }
  expect(screen.getByText("Total Amount:")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Expense|Cancel/ })).toBeNull();
});
