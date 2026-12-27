import { describe, expect, test } from "vitest";
import type { Recipe, RecipeRecord } from "@/types/recipe";
import { createRecipeSchema, EMPTY_LINE, toFormValues, toPayload } from "./recipeSchema";
import type { RecipeFormInput, RecipePayload } from "./recipeSchema";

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

test("leaves out a line without its item from sizes that the dish no longer has", () => {
  const deleted = { ...straw, storageItemId: null };
  const stored: Recipe = {
    ...recipe,
    sizeVariantRecipes: [{ size: "Medium", totalIngredientCost: 1, otherCost: 0, ingredients: [deleted, straw] }],
  };
  const values = toFormValues(stored, { ...sizedRecord, hasSizeVariants: false });
  expect(getErrors(values, stored)).toEqual({});
  expect(toPayload(createRecipeSchema(stored).parse(values), "dish")).toMatchObject({
    ingredients: [straw],
    sizeVariantRecipes: [{ size: "Medium", ingredients: [straw] }],
  });
  // While the size is shown, its line has to be corrected.
  expect(getErrors(toFormValues(stored, sizedRecord), stored)).toHaveProperty(["sizes.0.ingredients.0.storageItemId"]);
});

test("sends sizes only for a dish", () => {
  const values = createRecipeSchema(recipe).parse(toFormValues(recipe, record));
  expect(toPayload(values, "dish")).toMatchObject({ dishId: "latte", sizeVariantRecipes: [] });
  expect(Object.keys(toPayload(values, "topping"))).not.toContain("sizeVariantRecipes");
});

describe("sizes that the dish got after its recipe was made", () => {
  const base: Recipe = { ...recipe, ingredients: [{ ...straw, quantity: 2, notes: "bent" }], otherCost: 1500 };
  const mediumAndLarge: RecipeRecord = { ...sizedRecord, sizeVariants: [{ size: "Medium" }, { size: "Large" }] };
  const parse = (stored: Recipe): RecipePayload =>
    toPayload(createRecipeSchema(stored).parse(toFormValues(stored, mediumAndLarge)), "dish");

  test("each start with a copy of the base recipe, which is kept", () => {
    const copy = { totalIngredientCost: 0, otherCost: 1500, ingredients: base.ingredients };
    expect(toFormValues(base, mediumAndLarge).sizes.map(({ isCopied }) => isCopied)).toEqual([true, true]);
    expect(parse(base)).toMatchObject({ ingredients: base.ingredients, otherCost: 1500 });
    expect(parse(base).sizeVariantRecipes).toEqual([
      { size: "Medium", ...copy },
      { size: "Large", ...copy },
    ]);
  });

  test("follow the stored sizes, which stay as they are, also those that the dish no longer has", () => {
    const small = { size: "Small", totalIngredientCost: 1, otherCost: 0, ingredients: [straw] };
    const medium = { size: "Medium", totalIngredientCost: 2, otherCost: 1000, ingredients: [] };
    const stored = { ...base, sizeVariantRecipes: [small, medium] };
    expect(toFormValues(stored, mediumAndLarge).sizes.map(({ isCopied }) => isCopied)).toEqual([false, false, true]);
    expect(parse(stored).sizeVariantRecipes).toEqual([
      small,
      medium,
      { size: "Large", totalIngredientCost: 0, otherCost: 1500, ingredients: base.ingredients },
    ]);
  });

  test("have no lines when the base recipe has none, so they do not block a save", () => {
    const medium = { size: "Medium", totalIngredientCost: 2, otherCost: 1000, ingredients: [straw] };
    const stored = { ...recipe, ingredients: [], sizeVariantRecipes: [medium] };
    expect(toFormValues(stored, mediumAndLarge).sizes[1].isCopied).toBe(false);
    expect(parse(stored).sizeVariantRecipes).toEqual([
      medium,
      { size: "Large", totalIngredientCost: 0, otherCost: 0, ingredients: [] },
    ]);
  });
});
