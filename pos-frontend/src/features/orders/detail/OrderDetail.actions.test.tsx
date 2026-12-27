// @vitest-environment jsdom
import { act, cleanup, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { activeStore } from "@/pages/editedRecord.testUtils";
import {
  backend,
  click,
  customer,
  failSaves,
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

const NO_CHANGES = [["info", "No changes to update"]];
const saved = (body: object): unknown[] => [["put", ORDER_URL, body]];

describe("payment and status", () => {
  const completed = { orderStatus: "completed" };
  test.each<[string, string, string | null, object | null, string]>([
    ["Cash Payment", "pending", null, { ...completed, paymentMethod: "Cash" }, "status, payment method"],
    ["Cash Payment", "progress", null, { ...completed, paymentMethod: "Cash" }, "status, payment method"],
    ["Cash Payment", "ready", "Cash", completed, "status"],
    ["Cash Payment", "completed", "Banking", { paymentMethod: "Cash" }, "payment method"],
    ["Cash Payment", "completed", "Cash", null, ""],
    ["Cash Payment", "cancelled", "Card", { ...completed, paymentMethod: "Cash" }, "status, payment method"],
    ["Banking", "progress", null, { ...completed, paymentMethod: "Banking" }, "status, payment method"],
    ["Banking", "completed", "Card", { paymentMethod: "Banking" }, "payment method"],
    ["Banking", "completed", "Banking", null, ""],
    ["Cancel Order", "pending", null, { orderStatus: "cancelled" }, "status"],
    ["Cancel Order", "progress", "Cash", { orderStatus: "cancelled" }, "status"],
    ["Cancel Order", "ready", null, { orderStatus: "cancelled" }, "status"],
    ["Cancel Order", "completed", "Cash", { orderStatus: "cancelled" }, "status"],
    ["Cancel Order", "cancelled", "Cash", null, ""],
  ])("%s on a %s order paid with %s", async (name, orderStatus, paymentMethod, body, changes) => {
    await openOrder({ orderStatus, paymentMethod });
    await click(name);
    expect(saves()).toEqual(body ? saved(body) : []);
    expect(messages()).toEqual(body ? [["success", `Order ${changes} updated successfully!`]] : NO_CHANGES);
  });

  test("a failure is shown, and the order stays as it was", async () => {
    await openOrder();
    failSaves();
    await click("Cash Payment");
    expect(messages()).toEqual([["error", "The server says no"]]);
    expect(screen.getByRole("button", { name: "Cash Payment" }).className).not.toContain("bg-green-600");
  });

  test("the page shows the order as it is after a save", async () => {
    await openOrder();
    backend.beforeSave = () => {
      backend.order = { ...backend.order, orderStatus: "completed", paymentMethod: "Cash" };
    };
    await click("Cash Payment");
    expect(screen.getByRole("button", { name: "Cash Payment" }).className).toContain("bg-green-600");
    expect(screen.queryByRole("button", { name: "Edit Order" })).toBeNull();
  });

  test("nothing else can be saved meanwhile", async () => {
    await openOrder({ customer });
    let finish = (): void => undefined;
    backend.beforeSave = () => new Promise((resolve) => (finish = resolve));
    await click("Banking");
    const enabled = screen.getAllByRole<HTMLButtonElement>("button").filter((button) => !button.disabled);
    expect(enabled.map((button) => button.getAttribute("aria-label"))).toEqual(["Go back"]);
    await act(async () => finish());
    await settle();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Banking" }).disabled).toBe(false);
  });
});

describe("the vendor", () => {
  test("is saved on its own", async () => {
    await openOrder();
    await click("Grab");
    expect(saves()).toEqual([]);
    await click("Update Vendor");
    expect(saves()).toEqual(saved({ thirdPartyVendor: "Grab" }));
    expect(messages()).toEqual([["success", "Order vendor updated successfully!"]]);
  });

  test("is saved together with a payment", async () => {
    await openOrder();
    await click("Shopee");
    await click("Cash Payment");
    expect(saves()).toEqual(saved({ orderStatus: "completed", paymentMethod: "Cash", thirdPartyVendor: "Shopee" }));
    expect(messages()).toEqual([["success", "Order status, payment method, vendor updated successfully!"]]);
  });

  test("goes back to none", async () => {
    await openOrder({ thirdPartyVendor: "BeFood" });
    await click("Direct");
    await click("Update Vendor");
    expect(saves()).toEqual(saved({ thirdPartyVendor: "None" }));
  });

  test("is none for an old order without one, and is saved with the next change", async () => {
    await openOrder({ thirdPartyVendor: undefined });
    expect(screen.queryByRole("button", { name: "Update Vendor" })).not.toBeNull();
    await click("Cancel Order");
    expect(saves()).toEqual(saved({ orderStatus: "cancelled", thirdPartyVendor: "None" }));
  });
});

test("the QR code shows what is left to pay and the account of the store", async () => {
  await openOrder(
    { bills: { subtotal: 120000, promotionDiscount: 20000, total: 100000, tax: 8000, totalWithTax: 108000 } },
    { activeStore: { ...activeStore, code: "HVB", bankName: "VCB", bankAccountNumber: "123", bankAccountName: "HIKO" } }
  );
  await click("Show QR");
  const dialog = screen.getByRole("dialog");
  expect(textOf(dialog)).toBe("Banking paymentHikoAmount to transfer108.000 ₫VCB123HIKOClose");
  expect(within(dialog).getByRole("img").getAttribute("src")).toBe("/bank-qr-hvb.jpg");
  await click(within(dialog).getAllByRole("button", { name: "Close" })[0]);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(saves()).toEqual([]);
});

describe("deleting", () => {
  const cancelled = { orderStatus: "cancelled", customerDetails: { name: "Mai" } };
  const confirm = (name: string): Promise<void> => click(within(screen.getByRole("dialog")).getByRole("button", { name }));

  test("asks first, and then leads to the orders", async () => {
    const { container } = await openOrder(cancelled);
    await click("Delete Order (Admin)");
    expect(textOf(screen.getByRole("dialog"))).toContain(
      "Are you sure you want to delete this order?  Order ID: 34567890 Customer: Mai Total: 120.000 ₫  This action cannot be undone."
    );
    expect(saves()).toEqual([]);
    await confirm("Delete");
    expect(saves()).toEqual([["delete", ORDER_URL, undefined]]);
    expect(messages()).toEqual([["success", "Order deleted successfully!"]]);
    expect(textOf(container)).not.toContain("Order Details");
  });

  test("does nothing without a confirmation", async () => {
    await openOrder({ orderStatus: "pending" });
    await click("Delete Order (Admin)");
    expect(textOf(screen.getByRole("dialog"))).toContain("Customer: Walk-in Customer");
    await confirm("Cancel");
    expect(saves()).toEqual([]);
  });

  test("stays on the page after a failure", async () => {
    await openOrder(cancelled);
    failSaves();
    await click("Delete Order (Admin)");
    await confirm("Delete");
    expect(messages()).toEqual([["error", "The server says no"]]);
    expect(screen.queryByText("Order Details")).not.toBeNull();
  });
});
