import { describe, expect, test } from "vitest";
import { toOptions } from "@/shared/lib/options";

describe("toOptions", () => {
  test("lists the values with their labels, in label-map order", () => {
    const labels: Record<"b" | "a", string> = { b: "Second letter", a: "First letter" };

    expect(toOptions(labels)).toEqual([
      { value: "b", label: "Second letter" },
      { value: "a", label: "First letter" },
    ]);
  });
});
