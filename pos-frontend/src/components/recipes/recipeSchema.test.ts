import { expect, test } from "vitest";
import type { Recipe, RecipeRecord } from "@/types/recipe";
import { createRecipeSchema, EMPTY_LINE, toFormValues, toPayload } from "./recipeSchema";
import type { RecipeFormInput } from "./recipeSchema";

const record: RecipeRecord = { _id: "latte", name: "Latte" };
const sizedRecord: RecipeRecord = { ...record, hasSizeVariants: true, sizeVariants: [{ size: "Medium" }] };
const straw = { storageItemId: "straw", quantity: 1, unit: "piece", notes: "" };
const recipe: Recipe = { _id: "recipe-1", ingredients: [straw] };

const getErrors = (values: RecipeFormInput, stored: Recipe | null = null): Record<string, string> =>
  Object.fromEntries(
    (createRecipeSchema(stored).safeParse(values).error?.issues ?? []).map(({ path, message }) => [
      path.join("."),
      message,
    ])
  );

test("starts with one empty line, or one per size", () => {
  expect(toFormValues(null, record)).toMatchObject({ hasSizes: false, ingredients: [EMPTY_LINE], sizes: [] });
  expect(toFormValues(null, sizedRecord)).toMatchObject({
    hasSizes: true,
    ingredients: [],
    sizes: [{ size: "Medium", ingredients: [EMPTY_LINE] }],
  });
  // Old sizes of a dish that has none now.
  expect(toFormValues(null, { ...sizedRecord, hasSizeVariants: false }).hasSizes).toBe(false);
});

test("reports errors only for the lines that are shown", () => {
  const values = toFormValues(null, sizedRecord);
  expect(getErrors({ ...values, ingredients: [EMPTY_LINE], otherCost: "-1" })).toEqual({
    "sizes.0.ingredients.0.storageItemId": "Choose a storage item or remove this line",
    "sizes.0.ingredients.0.quantity": "Enter a quantity",
  });
  expect(getErrors({ ...values, hasSizes: false })).toEqual({
    hasSizes: "Please add at least one storage item with quantity",
  });
});

test.each([
  ["0.29", undefined],
  ["1.005", "Quantity can have at most 2 decimals"],
  ["0", "Quantity must be greater than 0"],
  ["invalid", "Enter a valid number"],
])("checks a quantity of %s", (quantity, message) => {
  const values = toFormValues(recipe, record);
  values.ingredients[0].quantity = quantity;
  expect(getErrors(values, recipe)["ingredients.0.quantity"]).toBe(message);
});

test("accepts a stored number that cannot be typed only for the recipe that has it", () => {
  const stored = { ...recipe, ingredients: [{ ...straw, quantity: 0.005 }], otherCost: 1500 };
  const values = toFormValues(stored, record);
  expect(getErrors(values, stored)).toEqual({});
  expect(Object.keys(getErrors(values, recipe))).toEqual(["ingredients.0.quantity", "otherCost"]);
});

test("leaves out hidden base lines whose item is gone, because the backend refuses them", () => {
  const stored: Recipe = {
    ...recipe,
    ingredients: [{ ...straw, storageItemId: null }, straw],
    sizeVariantRecipes: [{ size: "Medium", ingredients: [straw] }],
  };
  const values = createRecipeSchema(stored).parse(toFormValues(stored, sizedRecord));
  expect(toPayload(values, "dish").ingredients).toEqual([straw]);
});

test("sends sizes only for a dish", () => {
  const values = createRecipeSchema(recipe).parse(toFormValues(recipe, record));
  expect(toPayload(values, "dish")).toMatchObject({ dishId: "latte", sizeVariantRecipes: [] });
  expect(Object.keys(toPayload(values, "topping"))).not.toContain("sizeVariantRecipes");
});
