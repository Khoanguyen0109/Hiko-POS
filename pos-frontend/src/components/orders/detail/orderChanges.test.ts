import { expect, test } from "vitest";
import type { Order } from "@/types/order";
import { describeOrderChanges, getOrderChanges } from "./orderChanges";
import type { OrderChanges } from "./orderChanges";

const order: Order = { _id: "o1", orderStatus: "progress", paymentMethod: "Cash", thirdPartyVendor: "Grab", items: [] };

test.each<[string, OrderChanges, OrderChanges, string]>([
  ["nothing", {}, {}, ""],
  ["what the order already has", { orderStatus: "progress", paymentMethod: "Cash", thirdPartyVendor: "Grab" }, {}, ""],
  ["one new value", { orderStatus: "progress", thirdPartyVendor: "None" }, { thirdPartyVendor: "None" }, "vendor"],
  [
    "only new values",
    { thirdPartyVendor: "Shopee", paymentMethod: "Banking", orderStatus: "completed" },
    { orderStatus: "completed", paymentMethod: "Banking", thirdPartyVendor: "Shopee" },
    "status, payment method, vendor",
  ],
])("%s", (_name, wanted, changes, description) => {
  expect(getOrderChanges(order, wanted)).toEqual(changes);
  expect(describeOrderChanges(changes)).toBe(description);
});

test("an old order without a vendor or payment gets them", () => {
  const wanted: OrderChanges = { paymentMethod: "Card", thirdPartyVendor: "None" };
  expect(getOrderChanges({ ...order, paymentMethod: null, thirdPartyVendor: undefined }, wanted)).toEqual(wanted);
});
