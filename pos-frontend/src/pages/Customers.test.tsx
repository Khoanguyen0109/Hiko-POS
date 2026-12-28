// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import Customers from "./Customers";

const { updateCustomer, enqueueSnackbar } = vi.hoisted(() => ({ updateCustomer: vi.fn(), enqueueSnackbar: vi.fn() }));

const customers = [
  { _id: "c1", name: "Lan Anh", nickname: "Lan", phone: "0901", totalDishCount: 12 },
  { _id: "c2", name: "", nickname: "", phone: "0902" },
];

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/redux/api/endpoints", () => ({
  useGetCustomersQuery: () => ({ data: customers, isLoading: false }),
  useUpdateCustomerMutation: () => [updateCustomer],
}));

const field = (label: string): HTMLInputElement => {
  const labels = [...screen.getByRole("dialog").querySelectorAll("label")];
  const input = labels.find(({ textContent }) => textContent === label)?.parentElement?.querySelector("input");
  if (!input) throw new Error(`No field ${label}`);
  return input;
};
const type = (label: string, value: string): void => {
  fireEvent.change(field(label), { target: { value } });
};
const open = (index: number): void => {
  fireEvent.click(screen.getAllByRole("button", { name: "View" })[index]);
};
const save = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
  });
};

beforeEach(() => {
  vi.resetAllMocks();
  updateCustomer.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

afterEach(cleanup);

test("saves trimmed names, and stays open with the new name", async () => {
  render(<Customers />);
  open(0);
  expect([field("Name").value, field("Nickname").value]).toEqual(["Lan Anh", "Lan"]);
  type("Name", " Mai Hoa ");
  type("Nickname", "");
  await save();
  expect(updateCustomer).toHaveBeenCalledExactlyOnceWith({ customerId: "c1", name: "Mai Hoa", nickname: "" });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Customer updated!", { variant: "success" });
  expect(screen.getByRole("dialog").textContent).toContain("MH090112 dishes ordered");
  expect(field("Name").value.trim()).toBe("Mai Hoa");
});

test("saves a customer without names, and starts from the next one", async () => {
  render(<Customers />);
  open(0);
  type("Name", "Typed");
  fireEvent.click(screen.getAllByRole("button", { name: "Close" }).at(-1)!);
  open(1);
  expect([field("Name").value, field("Nickname").value]).toEqual(["", ""]);
  await save();
  expect(updateCustomer).toHaveBeenCalledExactlyOnceWith({ customerId: "c2", name: "", nickname: "" });
});

test("stays open and says why saving failed", async () => {
  updateCustomer.mockReturnValue({ unwrap: () => Promise.reject({}) });
  render(<Customers />);
  open(0);
  type("Name", "Mai");
  await save();
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Update failed", { variant: "error" });
  expect(field("Name").value).toBe("Mai");
});

// From here on: rules that the form did not have before.

test("does not open a customer again whose sheet was closed during the save", async () => {
  let finish = (): void => undefined;
  updateCustomer.mockReturnValue({ unwrap: () => new Promise<void>((resolve) => (finish = resolve)) });
  render(<Customers />);
  open(0);
  await save();
  fireEvent.click(screen.getAllByRole("button", { name: "Close" }).at(-1)!);
  await act(async () => finish());
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Customer updated!", { variant: "success" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("keeps what is typed during a save, also when it is the old name again", async () => {
  let finish = (): void => undefined;
  updateCustomer.mockReturnValue({ unwrap: () => new Promise<void>((resolve) => (finish = resolve)) });
  render(<Customers />);
  open(0);
  type("Name", " Mai ");
  type("Nickname", " M ");
  await save();
  type("Name", "Lan Anh");
  await act(async () => finish());
  expect([field("Name").value, field("Nickname").value]).toEqual(["Lan Anh", "M"]);
  await save();
  expect(updateCustomer).toHaveBeenLastCalledWith({ customerId: "c1", name: "Lan Anh", nickname: "M" });
});
