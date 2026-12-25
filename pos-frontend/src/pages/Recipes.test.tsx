// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { formatVND } from "@/shared/lib/money";
import Recipes from "./Recipes";
import { answerRequests, renderPage } from "./renderPage.testUtils";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

const line = { storageItemId: "i1", quantity: 1, unit: "g" };
const sizes = [
  { size: "Medium", price: 40_000 },
  { size: "Large", price: 50_000 },
];
const dish = { _id: "d1", name: "Latte", price: 50_000, hasSizeVariants: true, sizeVariants: sizes };
/** One line at 5,000 in the base recipe, three lines in the sizes. */
const recipe = {
  _id: "r1",
  dishId: dish as object | null,
  ingredients: [line],
  totalIngredientCost: 5_000,
  sizeVariantRecipes: [
    { size: "Medium", ingredients: [line], totalIngredientCost: 10_000 },
    { size: "Large", ingredients: [line, line], totalIngredientCost: 20_000 },
  ],
};
const SIZES_COST = `${formatVND(10_000)} - ${formatVND(20_000)}`;

afterEach(cleanup);

type RecipeChanges = Partial<typeof recipe>;

/** The totals of the cards for the sizes M and L. */
const showTotals = async (...recipes: RecipeChanges[]): Promise<(string | null | undefined)[]> => {
  answerRequests(({ url }) =>
    url === "/api/recipe" ? recipes.map((changes, index) => ({ ...recipe, _id: `r${index}`, ...changes })) : []
  );
  await renderPage(<Recipes />);
  await screen.findAllByRole("button", { name: /edit/i });
  return ["M", "L"].map((size) => screen.getByText(`Total recipe cost (${size})`).parentElement?.textContent);
};

/** The texts of the only row: the lines and the cost. */
const showRecipe = async (changes: RecipeChanges): Promise<(string | null)[]> => {
  answerRequests(({ url }) => (url === "/api/recipe" ? [{ ...recipe, ...changes }] : []));
  await renderPage(<Recipes />);
  const row = (await screen.findByRole("button", { name: /edit/i })).closest("tr") as HTMLElement;
  return within(row)
    .getAllByRole("cell")
    .slice(1, 3)
    .map(({ textContent }) => textContent);
};

describe("the total costs per size", () => {
  const total = (size: "M" | "L", cost: string, count = ""): string =>
    `${size === "M" ? "Medium" : "Large"}${cost}Total recipe cost (${size})${count}`;

  test("add up the dishes that have the size", async () => {
    expect(await showTotals({}, {})).toEqual([
      total("M", formatVND(20_000), "2 recipes"),
      total("L", formatVND(40_000), "2 recipes"),
    ]);
  });

  test("leave out the old sizes of a dish without sizes", async () => {
    expect(
      await showTotals({}, { dishId: { ...dish, hasSizeVariants: false } }, { dishId: { ...dish, sizeVariants: [] } })
    ).toEqual([total("M", formatVND(10_000), "1 recipe"), total("L", formatVND(20_000), "1 recipe")]);
  });

  test("leave out a size that the dish no longer has", async () => {
    expect(await showTotals({ dishId: { ...dish, sizeVariants: [sizes[0]] } })).toEqual([
      total("M", formatVND(10_000), "1 recipe"),
      total("L", "—"),
    ]);
  });

  test("keep what is stored for a deleted dish", async () => {
    expect(await showTotals({ dishId: null })).toEqual([
      total("M", formatVND(10_000), "1 recipe"),
      total("L", formatVND(20_000), "1 recipe"),
    ]);
  });
});

test("a dish with sizes shows the lines and costs of its sizes", async () => {
  expect(await showRecipe({})).toEqual(["3", SIZES_COST]);
});

test.each([
  ["sizes switched off", { hasSizeVariants: false }],
  ["an empty list of sizes", { sizeVariants: [] }],
])("a dish with %s shows its base recipe, not the old sizes", async (_case, changes) => {
  expect(await showRecipe({ dishId: { ...dish, ...changes } })).toEqual(["1", formatVND(5_000)]);
});

test("a dish without old sizes shows its base recipe", async () => {
  expect(await showRecipe({ dishId: { ...dish, hasSizeVariants: false }, sizeVariantRecipes: [] })).toEqual([
    "1",
    formatVND(5_000),
  ]);
});

test("a recipe whose dish was deleted shows what is stored", async () => {
  expect(await showRecipe({ dishId: null })).toEqual(["3", SIZES_COST]);
});
