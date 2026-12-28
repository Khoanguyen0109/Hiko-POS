import { expect, test } from "vitest";
import { categorySchema, toFormValues, toPayload } from "./categorySchema";

const details = { name: "Rent", description: "Monthly", color: "#10B981", isActive: false };
const category = { _id: "category-1", ...details };

test("a category goes through the form unchanged", () => {
  expect(toPayload(categorySchema.parse(toFormValues(category)), "edit")).toEqual(details);
});

test("a new category is active and blue, and needs a name", () => {
  expect(toFormValues(null)).toEqual({ name: "", description: "", color: "#3B82F6", isActive: true });
  for (const name of ["", "  "]) {
    const result = categorySchema.safeParse({ ...toFormValues(null), name });
    expect(result.error?.issues.map(({ path, message }) => [path[0], message])).toEqual([
      ["name", "Enter a category name"],
    ]);
  }
});

test("an empty description is left out of a create, and cleared by an update", () => {
  const values = categorySchema.parse({ ...details, description: "" });
  expect(toPayload(values, "create")).toEqual({ name: "Rent", color: "#10B981", isActive: false });
  expect(toPayload(values, "edit")).toEqual({ ...details, description: "" });
});
