// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  backend,
  click,
  customer,
  failSaves,
  freeDishReward,
  messages,
  openOrder,
  ORDER_URL,
  saves,
  settle,
  startBackend,
  textOf,
} from "./orderDetail.testUtils";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

beforeEach(startBackend);
afterEach(cleanup);

const input = (): HTMLInputElement => screen.getByPlaceholderText("Search by phone or name…");
const searches = (): unknown[] =>
  backend.requests.filter(({ url }) => url === "/api/customer/search").map(({ params }) => params);

const type = (value: string): void => {
  fireEvent.change(input(), { target: { value } });
};
/** Types, and waits for the answer to the search. */
const search = async (value: string, result: string): Promise<void> => {
  type(value);
  await waitFor(() => expect(screen.queryByText(result)).not.toBeNull());
};

test("a customer is searched from two characters, shortly after the last one, and is assigned", async () => {
  backend.customers = [customer, { _id: "c2", phone: "0900000002" }];
  await openOrder();
  type("L");
  await act(async () => new Promise((resolve) => setTimeout(resolve, 350)));
  expect(searches()).toEqual([]);
  type("La");
  await search("Lan", "Lan Tran");
  expect(searches()).toEqual([{ q: "Lan" }]);
  expect(screen.getAllByRole("button", { name: /09000000/ }).map(textOf)).toEqual([
    "LTLan Tran0900000001",
    "009000000020900000002",
  ]);

  backend.beforeSave = () => {
    backend.order = { ...backend.order, customer };
  };
  await click(/Lan Tran/);
  expect(saves()).toEqual([["put", ORDER_URL, { customer: "c1" }]]);
  expect(messages()).toEqual([["success", "Customer assigned!"]]);
  expect(textOf(screen.getByRole("button", { name: "Remove customer" }).parentElement)).toBe("LTLan Tran0900000001");
});

test("a new customer is created from a full phone number, and assigned", async () => {
  await openOrder();
  await search("0912345678", "Create new customer");
  await click(/Create new customer/);
  expect(saves()).toEqual([
    ["post", "/api/customer/", { phone: "0912345678" }],
    ["put", ORDER_URL, { customer: "c9" }],
  ]);
  expect(messages()).toEqual([["success", "Customer assigned!"]]);
  expect(input().value).toBe("");
});

test("a customer that could not be created is not assigned", async () => {
  await openOrder();
  await search("0912345678", "Create new customer");
  failSaves("");
  await click(/Create new customer/);
  expect(saves()).toHaveLength(1);
  expect(messages()).toEqual([["error", "Failed to create customer"]]);
  expect(input().value).toBe("0912345678");
});

test("the results close with a click elsewhere, and the text can be cleared", async () => {
  await openOrder();
  await search("Nobody", "No customers found");
  fireEvent.mouseDown(input());
  expect(screen.queryByText("No customers found")).not.toBeNull();
  fireEvent.mouseDown(document.body);
  expect(screen.queryByText("No customers found")).toBeNull();
  fireEvent.focus(input());
  expect(screen.queryByText("No customers found")).not.toBeNull();
  await click(input().nextElementSibling as HTMLElement);
  expect(input().value).toBe("");
  expect(screen.queryByText("No customers found")).toBeNull();
});

test("removing the customer also removes the reward", async () => {
  const appliedReward = { rewardProgram: { _id: "p2", name: "Free tea" }, type: freeDishReward.type, discountAmount: 1 };
  await openOrder({ customer, appliedReward });
  backend.beforeSave = () => {
    backend.order = { ...backend.order, customer: null, appliedReward: null };
  };
  await click("Remove customer");
  expect(saves()).toEqual([["put", ORDER_URL, { customer: null, appliedReward: null }]]);
  expect(messages()).toEqual([["success", "Customer removed!"]]);
  expect(input().value).toBe("");
  expect(screen.queryByText("Apply Reward")).toBeNull();
});

test.each([
  ["Remove customer", "Failed to remove customer", { customer }],
  [/Lan Tran/, "Failed to assign customer", {}],
])("a failure of %s is shown", async (name, message, changes) => {
  backend.customers = [customer];
  await openOrder(changes);
  if (!("customer" in changes)) await search("Lan", "Lan Tran");
  failSaves("");
  await click(name);
  expect(messages()).toEqual([["error", message]]);
  await settle();
  expect(screen.queryByRole("button", { name: "Remove customer" }) !== null).toBe("customer" in changes);
});
