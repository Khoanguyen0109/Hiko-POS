import { describe, expect, test } from "vitest";
import type { ApiState } from "./refetches";
import { showsRecord } from "./refetches";

const provided: ApiState["provided"] = {
  Supplier: { r1: ["suppliers"], r2: ["suppliers", "others"], LIST: ["suppliers", "others", "empty"] },
  Order: { o1: ["orders"], LIST: ["orders"] },
  Ticket: { SUMMARY: ["summary"] },
  StorageItem: { i1: ["items"], LIST: ["items", "copies"], OVERVIEW: ["overview"] },
  Topping: { t1: ["toppings"], "STORES-t1": ["toppingStores"], "STORES-t2": ["otherStores"] },
  Docs: { TREE: ["tree"] },
};

describe("showsRecord", () => {
  test.each([
    ["the list of the record", "suppliers", "r1"],
    ["a list whose tags carry no ids, of the same kind", "overview", "store-item-i1"],
    ["a list without the record that may have failed", "empty", "r1"],
    ["the settings of the record", "toppingStores", "t1"],
    ["a list whose tags carry no ids, for a record that no list provides", "tree", "n1"],
  ])("follows %s", (_name, queryKey, recordKey) => {
    expect(showsRecord(provided, queryKey, recordKey)).toBe(true);
  });

  test.each([
    ["a list with only other records", "others", "r1"],
    ["a list of another kind", "orders", "r1"],
    ["totals of another kind", "summary", "r1"],
    ["the settings of another record", "otherStores", "t1"],
    ["a query that was never answered", "new", "r1"],
  ])("ignores %s", (_name, queryKey, recordKey) => {
    expect(showsRecord(provided, queryKey, recordKey)).toBe(false);
  });
});
