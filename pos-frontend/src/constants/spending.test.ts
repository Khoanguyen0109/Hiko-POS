import { describe, expect, test } from "vitest";
import {
  SPENDING_PAYMENT_METHOD,
  SPENDING_PAYMENT_METHOD_LABEL,
  SPENDING_PAYMENT_STATUS,
  SPENDING_PAYMENT_STATUS_LABEL,
} from "@/constants/spending";
import { toOptions } from "@/shared/lib/options";

describe("spending values", () => {
  test("match the values the backend stores", () => {
    expect(SPENDING_PAYMENT_STATUS).toEqual({
      PENDING: "pending",
      PAID: "paid",
      OVERDUE: "overdue",
      CANCELLED: "cancelled",
    });
    expect(SPENDING_PAYMENT_METHOD).toEqual({
      CASH: "cash",
      BANK_TRANSFER: "bank_transfer",
      CREDIT_CARD: "credit_card",
      DEBIT_CARD: "debit_card",
      CHECK: "check",
      OTHER: "other",
    });
  });
});

describe("spending labels", () => {
  test.each([
    ["SPENDING_PAYMENT_STATUS", SPENDING_PAYMENT_STATUS, SPENDING_PAYMENT_STATUS_LABEL],
    ["SPENDING_PAYMENT_METHOD", SPENDING_PAYMENT_METHOD, SPENDING_PAYMENT_METHOD_LABEL],
  ])("cover every %s value", (_name, values, labels) => {
    expect(Object.keys(labels).sort()).toEqual(Object.values(values).sort());
  });

  test("keep the order and wording of the existing selects", () => {
    expect(toOptions(SPENDING_PAYMENT_STATUS_LABEL)).toEqual([
      { value: "pending", label: "Pending" },
      { value: "paid", label: "Paid" },
      { value: "overdue", label: "Overdue" },
      { value: "cancelled", label: "Cancelled" },
    ]);
    expect(toOptions(SPENDING_PAYMENT_METHOD_LABEL)).toEqual([
      { value: "cash", label: "Cash" },
      { value: "bank_transfer", label: "Bank Transfer" },
      { value: "credit_card", label: "Credit Card" },
      { value: "debit_card", label: "Debit Card" },
      { value: "check", label: "Check" },
      { value: "other", label: "Other" },
    ]);
  });
});
