import { expect, test } from "vitest";
import { toppingCategorySchema, toPayload } from "./toppingCategorySchema";

const error = (name: string): string | undefined => toppingCategorySchema.safeParse({ name }).error?.issues[0].message;

test("the name has 1 to 50 characters, without the spaces around it", () => {
  expect(error("  ")).toBe("Enter a category name");
  expect(error("A")).toBeUndefined();
  expect(error(` ${"a".repeat(50)} `)).toBeUndefined();
  expect(error("a".repeat(51))).toBe("Category name must be 50 characters or fewer");
});

test("sends the name without the spaces around it", () => {
  expect(toPayload({ name: " Pearls " })).toEqual({ name: "Pearls" });
});
