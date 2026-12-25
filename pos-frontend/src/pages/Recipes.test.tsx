// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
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

/** The texts of the only row: the lines and the cost. */
const showRecipe = async (changes: Partial<typeof recipe>): Promise<(string | null)[]> => {
  answerRequests(({ url }) => (url === "/api/recipe" ? [{ ...recipe, ...changes }] : []));
  await renderPage(<Recipes />);
  const row = (await screen.findByRole("button", { name: /edit/i })).closest("tr") as HTMLElement;
  return within(row)
    .getAllByRole("cell")
    .slice(1, 3)
    .map(({ textContent }) => textContent);
};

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
