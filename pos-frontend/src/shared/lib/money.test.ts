import { describe, expect, test } from "vitest";
import { formatPriceK, formatVND } from "@/shared/lib/money";

describe("formatVND", () => {
  test("formats whole dong with Vietnamese separators", () => {
    expect(formatVND(55000)).toBe("55.000\u00a0₫");
    expect(formatVND(0)).toBe("0\u00a0₫");
    expect(formatVND(-1500.6)).toBe("-1.501\u00a0₫");
  });

  test("shows zero for a missing price", () => {
    expect(formatVND(undefined)).toBe("0 ₫");
    expect(formatVND(null)).toBe("0 ₫");
  });
});

describe("formatPriceK", () => {
  test("rounds to thousands", () => {
    expect(formatPriceK(55000)).toBe("55k");
    expect(formatPriceK(55500)).toBe("56k");
    expect(formatPriceK(0)).toBe("0k");
    expect(formatPriceK(null)).toBe("0k");
  });
});
