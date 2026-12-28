import { expect, test } from "vitest";
import type { Store } from "@/types/store";
import { storeSchemas, toCreatePayload, toFormValues, toUpdatePayload } from "./storeSchema";
import type { StoreFormInput } from "./storeSchema";

// An older store without the fields that were added later.
const store = {
  _id: "s1",
  name: "Hiko",
  code: "HK1",
  isActive: true,
  settings: { currency: "EUR", timezone: "Asia/Ho_Chi_Minh", openTime: "7:30" },
} as Store;

const errors = (mode: "create" | "edit", changes: Partial<StoreFormInput>): unknown[] =>
  storeSchemas[mode]
    .safeParse({ ...toFormValues(store), ...changes })
    .error?.issues.map(({ path, message }) => [path[0], message]) ?? [];

test("an unchanged store has nothing to save, also without the optional fields", () => {
  expect(toUpdatePayload(storeSchemas.edit.parse(toFormValues(store)), store)).toEqual({});
});

test("a changed setting sends the others as they were", () => {
  const values = storeSchemas.edit.parse({ ...toFormValues(store), closeTime: "22:00" });
  expect(toUpdatePayload(values, store)).toEqual({
    settings: { currency: "EUR", timezone: "Asia/Ho_Chi_Minh", openTime: "07:30", closeTime: "22:00" },
  });
});

test("a new store starts with the settings of Vietnam", () => {
  const values = storeSchemas.create.parse({ ...toFormValues(null), name: "Hiko", code: "hk2" });
  expect(toCreatePayload(values)).toMatchObject({
    code: "HK2",
    address: "",
    settings: { currency: "VND", timezone: "Asia/Ho_Chi_Minh", openTime: "", closeTime: "" },
  });
});

test("the name and the code of a new store have at least two characters", () => {
  expect(errors("create", { name: "", code: " " })).toEqual([
    ["name", "Store name is required"],
    ["code", "Store code is required"],
  ]);
  expect(errors("create", { name: "H ", code: "H" })).toEqual([
    ["name", "Store name must be at least 2 characters"],
    ["code", "Store code must be at least 2 characters"],
  ]);
  expect(errors("edit", { code: "" })).toEqual([]);
});

test("the links must be complete, but the QR image can be a file of this app", () => {
  expect(errors("edit", { mapUrl: "maps.google.com", bankQrImage: "qr.png" })).toEqual([
    ["mapUrl", "Enter a valid URL"],
    ["bankQrImage", "Enter a valid URL"],
  ]);
  expect(errors("edit", { bankQrImage: "/bank-qr-hvb.jpg" })).toEqual([]);
});
