import { describe, expect, test } from "vitest";
import {
  CONTENT_UNIT,
  CONTENT_UNIT_LABEL,
  EXPORT_REASON,
  EXPORT_REASON_LABEL,
  IMPORT_SOURCE,
  IMPORT_SOURCE_LABEL,
  STORAGE_RECORD_STATUS,
  STORAGE_RECORD_STATUS_LABEL,
  STORAGE_UNIT,
  STORAGE_UNIT_LABEL,
} from "@/constants/storage";
import { toOptions } from "@/shared/lib/options";

describe("storage values", () => {
  test("match the values the backend stores", () => {
    expect(STORAGE_UNIT).toEqual({
      KG: "kg",
      G: "g",
      LITER: "liter",
      ML: "ml",
      PIECE: "piece",
      PACK: "pack",
      BOX: "box",
      BAG: "bag",
    });
    expect(CONTENT_UNIT).toEqual({ ML: "ml", LITER: "liter", G: "g", KG: "kg", PIECE: "piece" });
    expect(IMPORT_SOURCE).toEqual({ SUPPLIER: "supplier", FROM_STORE: "from_store" });
    expect(EXPORT_REASON).toEqual({
      PRODUCTION: "production",
      DAMAGED: "damaged",
      TO_STORE: "to_store",
    });
    expect(STORAGE_RECORD_STATUS).toEqual({
      PENDING: "pending",
      COMPLETED: "completed",
      CANCELLED: "cancelled",
    });
  });
});

describe("storage labels", () => {
  test.each([
    ["STORAGE_UNIT", STORAGE_UNIT, STORAGE_UNIT_LABEL],
    ["CONTENT_UNIT", CONTENT_UNIT, CONTENT_UNIT_LABEL],
    ["IMPORT_SOURCE", IMPORT_SOURCE, IMPORT_SOURCE_LABEL],
    ["EXPORT_REASON", EXPORT_REASON, EXPORT_REASON_LABEL],
    ["STORAGE_RECORD_STATUS", STORAGE_RECORD_STATUS, STORAGE_RECORD_STATUS_LABEL],
  ])("cover every %s value", (_name, values, labels) => {
    expect(Object.keys(labels).sort()).toEqual(Object.values(values).sort());
  });

  test("keep the order and wording of the existing selects", () => {
    expect(Object.values(STORAGE_UNIT_LABEL)).toEqual([
      "kg",
      "g",
      "liter",
      "ml",
      "piece",
      "pack",
      "box",
      "bag",
    ]);
    expect(Object.values(CONTENT_UNIT_LABEL)).toEqual(["ml", "liter", "g", "kg", "piece"]);
    expect(toOptions(IMPORT_SOURCE_LABEL)).toEqual([
      { value: "supplier", label: "Supplier" },
      { value: "from_store", label: "From Store" },
    ]);
    expect(toOptions(EXPORT_REASON_LABEL)).toEqual([
      { value: "production", label: "Used" },
      { value: "damaged", label: "Damaged" },
      { value: "to_store", label: "To Store" },
    ]);
  });
});
