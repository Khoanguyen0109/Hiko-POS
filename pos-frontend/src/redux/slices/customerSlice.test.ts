import { afterEach, beforeEach, expect, test, vi } from "vitest";
import customerReducer, { removeCustomer, setCustomer, updateTable } from "./customerSlice";

const initialState = customerReducer(undefined, { type: "init" });

beforeEach(() => {
  vi.useFakeTimers({ now: 1700000000000 });
});

afterEach(() => {
  vi.useRealTimers();
});

test("setting a customer stores the details under a new order id", () => {
  const state = customerReducer(initialState, setCustomer({ name: "Lan", phone: "0900000000", guests: 2 }));

  expect(state).toEqual({
    orderId: "1700000000000",
    customerName: "Lan",
    customerPhone: "0900000000",
    guests: 2,
    table: null,
  });
});

test("removing the customer clears everything except the order id", () => {
  const withCustomer = customerReducer(initialState, setCustomer({ name: "Lan", phone: "0900000000", guests: 2 }));
  const withTable = customerReducer(withCustomer, updateTable({ table: { tableId: "t1", tableNo: 4 } }));

  expect(withTable.table).toEqual({ tableId: "t1", tableNo: 4 });
  expect(customerReducer(withTable, removeCustomer())).toEqual({ ...initialState, orderId: "1700000000000" });
});
