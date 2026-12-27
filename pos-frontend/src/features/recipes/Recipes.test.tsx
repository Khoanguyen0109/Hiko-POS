// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { formatVND } from "@/shared/lib/money";
import Recipes from "./Recipes";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";

interface ApiRequestSeen {
  method: string;
  url: string;
}

const { enqueueSnackbar } = vi.hoisted(() => ({ enqueueSnackbar: vi.fn() }));
vi.mock("notistack", () => ({ enqueueSnackbar }));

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

afterEach(() => {
  cleanup();
  enqueueSnackbar.mockClear();
});

/** The messages given to the latest snackbar calls, ignoring the options. */
const snackbarMessages = (): unknown[] => enqueueSnackbar.mock.calls.map((call) => call[0]);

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

const topping = { _id: "t1", name: "Boba", price: 10_000 };
const toppingRecipe = {
  _id: "tr1",
  toppingId: topping as object | null,
  ingredients: [line],
  totalIngredientCost: 2_000,
};

describe("requests per tab", () => {
  test("loads both dish and topping recipes, and categories, up front", async () => {
    const seen: ApiRequestSeen[] = [];
    answerRequests(({ method, url }) => {
      seen.push({ method, url });
      if (url === "/api/recipe") return [recipe];
      if (url === "/api/topping-recipe") return [toppingRecipe];
      return [];
    });
    await renderPage(<Recipes />);
    await screen.findAllByRole("button", { name: /edit/i });
    expect(seen.map((request) => request.url)).toEqual(
      expect.arrayContaining(["/api/recipe", "/api/topping-recipe", "/api/category"])
    );
  });

  test("switching to the toppings tab shows the topping recipes, not the dish ones", async () => {
    answerRequests(({ url }) => {
      if (url === "/api/recipe") return [recipe];
      if (url === "/api/topping-recipe") return [toppingRecipe];
      return [];
    });
    await renderPage(<Recipes />);
    await screen.findByText("Latte");
    fireEvent.click(screen.getByRole("tab", { name: /toppings/i }));
    await screen.findByText("Boba");
    expect(screen.queryByText("Latte")).toBeNull();
  });
});

describe("the search box", () => {
  test("filters the dish table by dish name", async () => {
    answerRequests(({ url }) =>
      url === "/api/recipe" ? [recipe, { ...recipe, _id: "r2", dishId: { ...dish, name: "Milk tea" } }] : []
    );
    await renderPage(<Recipes />);
    await screen.findByText("Milk tea");
    fireEvent.change(screen.getByPlaceholderText(/search by dish name/i), { target: { value: "Milk" } });
    screen.getByText("Milk tea");
    expect(screen.queryByText("Latte")).toBeNull();
  });
});

describe("recalculate all", () => {
  test("recalculates dish costs on the dishes tab", async () => {
    const seen: ApiRequestSeen[] = [];
    answerRequests(({ method, url }) => {
      seen.push({ method, url });
      return url === "/api/recipe" ? [recipe] : [];
    });
    await renderPage(<Recipes />);
    await screen.findAllByRole("button", { name: /edit/i });
    fireEvent.click(screen.getByRole("button", { name: /recalculate all/i }));
    await waitFor(() => expect(snackbarMessages()).toEqual([expect.stringMatching(/dish costs recalculated/i)]));
    expect(seen).toEqual(
      expect.arrayContaining([{ method: "post", url: "/api/recipe/recalculate-all" }])
    );
  });

  test("recalculates topping costs on the toppings tab", async () => {
    const seen: ApiRequestSeen[] = [];
    answerRequests(({ method, url }) => {
      seen.push({ method, url });
      if (url === "/api/topping-recipe") return [toppingRecipe];
      return [];
    });
    await renderPage(<Recipes />);
    fireEvent.click(screen.getByRole("tab", { name: /toppings/i }));
    await screen.findAllByRole("button", { name: /edit/i });
    fireEvent.click(screen.getByRole("button", { name: /recalculate all/i }));
    await waitFor(() =>
      expect(snackbarMessages()).toEqual([expect.stringMatching(/topping costs recalculated/i)])
    );
    expect(seen).toEqual(
      expect.arrayContaining([{ method: "post", url: "/api/topping-recipe/recalculate-all" }])
    );
  });
});

describe("opening the editor", () => {
  test("add recipe on the dishes tab opens a blank dish editor", async () => {
    answerRequests(({ url }) => (url === "/api/recipe" ? [recipe] : []));
    await renderPage(<Recipes />);
    await screen.findAllByRole("button", { name: /edit/i });
    fireEvent.click(screen.getByRole("button", { name: /add recipe/i }));
    await screen.findByText("Select Dish");
  });

  test("edit on a dish row opens the editor for that dish", async () => {
    answerRequests(({ url }) => {
      if (url === "/api/recipe") return [recipe];
      if (url === "/api/recipe/dish/d1") return recipe;
      return [];
    });
    await renderPage(<Recipes />);
    fireEvent.click(await screen.findByRole("button", { name: /edit/i }));
    await screen.findByText("Recipe & Cost");
    expect(screen.getAllByText("Latte").length).toBeGreaterThan(0);
  });

  test("add recipe on the toppings tab opens a blank topping editor", async () => {
    answerRequests(({ url }) => (url === "/api/topping-recipe" ? [toppingRecipe] : []));
    await renderPage(<Recipes />);
    fireEvent.click(screen.getByRole("tab", { name: /toppings/i }));
    await screen.findAllByRole("button", { name: /edit/i });
    fireEvent.click(screen.getByRole("button", { name: /add recipe/i }));
    await screen.findByText("Select Topping");
  });
});

describe("loading and empty states", () => {
  test("shows an empty state when there are no dish recipes", async () => {
    answerRequests(() => []);
    await renderPage(<Recipes />);
    await screen.findByText(/no dish recipes found/i);
  });

  test("shows an error banner when the dish recipes request fails", async () => {
    answerRequests(({ url }) => {
      if (url === "/api/recipe") throw new Error("Failed to load recipes");
      return [];
    });
    await renderPage(<Recipes />);
    await screen.findByText(/failed to load recipes/i);
  });
});
