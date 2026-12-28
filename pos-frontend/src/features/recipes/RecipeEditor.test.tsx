// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import type { ComponentProps, ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { RecipeKind } from "@/types/recipe";
import RecipeEditor from "./RecipeEditor";
import {
  addLine,
  fieldOf,
  itemInput,
  lineCosts,
  matcha,
  oatMilk,
  oldSyrup,
  pickItem,
  quantityInput,
  removeLine,
  save,
  setLine,
  setValue,
  shownText,
  straw,
  unitChoices,
  unitSelect,
} from "./recipeEditor.testUtils";

const { saveDish, saveTopping, enqueueSnackbar, queries, recipes } = vi.hoisted(() => ({
  saveDish: vi.fn(),
  saveTopping: vi.fn(),
  enqueueSnackbar: vi.fn(),
  queries: { items: vi.fn(), dishes: vi.fn(), toppings: vi.fn() },
  /** The answers of the recipe queries, by the id of the dish or topping. */
  recipes: {} as Record<string, object>,
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/redux/api/endpoints", () => {
  const useRecipe = (id: unknown): object => (typeof id === "string" ? recipes[id] : {});
  return {
    useGetStorageItemsQuery: queries.items,
    useGetDishesQuery: queries.dishes,
    useGetToppingsQuery: queries.toppings,
    useGetRecipeByDishIdQuery: useRecipe,
    useGetToppingRecipeByToppingIdQuery: useRecipe,
    useCreateOrUpdateRecipeMutation: () => [saveDish, { isLoading: false }],
    useCreateOrUpdateToppingRecipeMutation: () => [saveTopping, { isLoading: false }],
  };
});

const latte = { _id: "latte", name: "Latte", price: 50_000, hasSizeVariants: false, sizeVariants: [] };
const tea = { _id: "tea", name: "Tea", price: 0, hasSizeVariants: false, sizeVariants: [] };
const sizedTea = {
  ...tea,
  hasSizeVariants: true,
  sizeVariants: [
    { size: "Medium", price: 40_000 },
    { size: "Large", price: 50_000 },
  ],
};

const loaded = (data: unknown): object => ({ data, currentData: data, isSuccess: true, isError: false });
const failed = (status: number): object => ({ isError: true, isSuccess: false, error: { status } });
const line = (storageItemId: unknown, quantity: number, unit: string, notes = ""): object => ({
  storageItemId,
  quantity,
  unit,
  notes,
});
/** A line as the backend returns it. */
const storedLine = (item: { _id: string }, quantity: number, unit: string, notes?: string): object => ({
  ...line(item, quantity, unit, notes),
  costPerUnit: 1,
  lineCost: 1,
});

const onClose = vi.fn();
const editor = (kind: RecipeKind, record: ComponentProps<typeof RecipeEditor>["record"]): ReactElement => (
  <RecipeEditor isOpen onClose={onClose} kind={kind} record={record} />
);

const saveOf = { dish: saveDish, topping: saveTopping };
/** The parts of the request that only one of the editors sends. */
const ownPayload = {
  dish: { dishId: "latte", sizeVariantRecipes: [] },
  topping: { toppingId: "latte" },
};
const emptyDetails = { servings: 1, prepTime: 0, instructions: "", notes: "", otherCost: 0 };

beforeEach(() => {
  vi.resetAllMocks();
  queries.items.mockReturnValue(loaded([matcha, oatMilk, straw, oldSyrup]));
  queries.dishes.mockReturnValue(loaded([latte, tea]));
  queries.toppings.mockReturnValue(loaded([latte, tea]));
  for (const request of [saveDish, saveTopping]) {
    request.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  }
  for (const id of Object.keys(recipes)) delete recipes[id];
  Object.assign(recipes, { latte: failed(404), tea: failed(404) });
});

afterEach(cleanup);

describe.each<RecipeKind>(["dish", "topping"])("the recipe of a %s", (kind) => {
  test("creates a recipe with decimals and package contents, and shows its costs", async () => {
    render(editor(kind, latte));
    setLine(0, "matcha", "0.05");
    addLine();
    setLine(1, "oat", "120.5");
    addLine();
    setLine(2, "straw", "1");
    expect(lineCosts()).toEqual(["50.000 ₫", "4.218 ₫", "501 ₫"]);
    setValue(fieldOf("Other cost (cup, labor, packaging, etc.)"), "3000");
    setValue(fieldOf(kind === "dish" ? "Servings" : "Servings per batch"), "2");
    setValue(fieldOf("Prep time (minutes)"), "5");
    setValue(fieldOf("Preparation steps"), " Whisk ");
    expect(shownText()).toContain("Storage items54.718 ₫Other cost3.000 ₫Total recipe cost57.718 ₫");
    expect(shownText()).toContain("Cost per serving: 28.859 ₫");
    await save();
    expect(saveOf[kind]).toHaveBeenCalledExactlyOnceWith({
      ...ownPayload[kind],
      ingredients: [line("matcha", 0.05, "kg"), line("oat", 120.5, "ml"), line("straw", 1, "piece")],
      servings: 2,
      prepTime: 5,
      instructions: " Whisk ",
      notes: "",
      otherCost: 3000,
    });
    expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith(
      kind === "dish" ? "Recipe saved and dish cost updated" : "Topping recipe saved and cost updated",
      { variant: "success" }
    );
    expect(onClose).toHaveBeenCalledOnce();
  });

  test("saves an unchanged recipe as it is stored", async () => {
    recipes.latte = loaded({
      _id: "recipe-1",
      [`${kind}Id`]: { _id: "latte", name: "Latte" },
      // The unit of the first line is not one that the item offers.
      ingredients: [storedLine(matcha, 5, "g", "sifted"), storedLine(oatMilk, 0.25, "box")],
      sizeVariantRecipes: [],
      totalIngredientCost: 1,
      servings: 3,
      prepTime: 4,
      instructions: "Whisk",
      notes: "Hot",
      otherCost: 2000,
    });
    render(editor(kind, latte));
    expect([0, 1].map((row) => itemInput(row).value)).toEqual(["Matcha (MATCHA)", "Oat milk (OAT)"]);
    expect(lineCosts()).toEqual(["5.000 ₫", "8.750 ₫"]);
    expect(shownText()).toContain("Total recipe cost15.750 ₫");
    await save();
    expect(saveOf[kind]).toHaveBeenCalledExactlyOnceWith({
      ...ownPayload[kind],
      ingredients: [line("matcha", 5, "g", "sifted"), line("oat", 0.25, "box")],
      servings: 3,
      prepTime: 4,
      instructions: "Whisk",
      notes: "Hot",
      otherCost: 2000,
    });
  });

  test("offers the units of the item, and starts with the one of the package content", () => {
    render(editor(kind, latte));
    setLine(0, "oat", "2");
    expect([unitSelect(0).value, unitChoices(0), lineCosts()]).toEqual(["ml", ["ml", "box"], ["70 ₫"]]);
    expect(shownText()).toContain("1 box = 1000 ml");
    setValue(unitSelect(0), "box");
    expect(lineCosts()).toEqual(["70.000 ₫"]);
    pickItem(0, "matcha");
    expect([unitSelect(0).value, unitChoices(0), quantityInput(0).value]).toEqual(["kg", ["kg"], "2"]);
  });

  test("leaves the other lines intact when one is added or removed", async () => {
    render(editor(kind, latte));
    setLine(0, "matcha", "0.1");
    addLine();
    setLine(1, "oat", "0.5", "box");
    addLine();
    setLine(2, "straw", "2");
    removeLine(0);
    expect([itemInput(0).value, quantityInput(0).value, unitSelect(0).value]).toEqual(["Oat milk (OAT)", "0.5", "box"]);
    expect([itemInput(1).value, quantityInput(1).value]).toEqual(["Straw (STRAW)", "2"]);
    addLine();
    expect([itemInput(2).value, quantityInput(2).value]).toEqual(["", ""]);
    setLine(2, "matcha", "0.2");
    await save();
    expect(saveOf[kind]).toHaveBeenCalledExactlyOnceWith({
      ...ownPayload[kind],
      ...emptyDetails,
      ingredients: [line("oat", 0.5, "box"), line("straw", 2, "piece"), line("matcha", 0.2, "kg")],
    });
  });

  test("needs at least one line with an item and a quantity", async () => {
    render(editor(kind, latte));
    await save();
    setValue(quantityInput(0), "1");
    await save();
    pickItem(0, "straw");
    setValue(quantityInput(0), "");
    await save();
    removeLine(0);
    await save();
    expect(saveOf[kind]).not.toHaveBeenCalled();
    expect(shownText() + JSON.stringify(enqueueSnackbar.mock.calls)).toContain(
      "Please add at least one storage item with quantity"
    );
    addLine();
    setLine(0, "straw", "1");
    await save();
    expect(saveOf[kind]).toHaveBeenCalledOnce();
  });

  test("clears the item while another one is searched", async () => {
    render(editor(kind, latte));
    setLine(0, "straw", "1");
    setValue(itemInput(0), "oat");
    expect(lineCosts()).toEqual(["0 ₫"]);
    await save();
    expect(saveOf[kind]).not.toHaveBeenCalled();
  });

  test.each([
    ["quantity", "-1"],
    ["quantity", "0.005"],
    ["other cost", "-1000"],
    ["other cost", "1500"],
    ["servings", "-1"],
    ["prep time", "-1"],
  ])("refuses a %s of %s", async (name, value) => {
    render(editor(kind, latte));
    setLine(0, "straw", "1");
    const fields: Record<string, HTMLInputElement> = {
      quantity: quantityInput(0),
      "other cost": fieldOf("Other cost (cup, labor, packaging, etc.)"),
      servings: fieldOf(kind === "dish" ? "Servings" : "Servings per batch"),
      "prep time": fieldOf("Prep time (minutes)"),
    };
    setValue(fields[name], value);
    await save();
    expect(saveOf[kind]).not.toHaveBeenCalled();
    setValue(fields[name], name === "other cost" ? "1000" : "1");
    await save();
    expect(saveOf[kind]).toHaveBeenCalledOnce();
  });

  test("reads an empty number as its default", async () => {
    recipes.latte = loaded({
      [`${kind}Id`]: "latte",
      ingredients: [storedLine(straw, 1, "piece")],
      servings: 3,
      prepTime: 4,
      otherCost: 2000,
    });
    render(editor(kind, latte));
    for (const label of [
      kind === "dish" ? "Servings" : "Servings per batch",
      "Prep time (minutes)",
      "Other cost (cup, labor, packaging, etc.)",
    ]) {
      setValue(fieldOf(label), "");
    }
    await save();
    expect(saveOf[kind]).toHaveBeenCalledExactlyOnceWith({
      ...ownPayload[kind],
      ...emptyDetails,
      ingredients: [line("straw", 1, "piece")],
    });
  });

  test("lets the user choose the record of a new recipe, and starts again with another one", async () => {
    render(editor(kind, null));
    expect(shownText()).toContain(`Please select a ${kind} to continue`);
    expect(screen.queryByRole("button", { name: "Save recipe" })).toBeNull();
    const choices = document.querySelector("select")!;
    expect([...choices.options].map(({ text }) => text)).toEqual([`Choose a ${kind}...`, "Latte", "Tea"]);
    setValue(choices, "latte");
    setLine(0, "matcha", "9");
    setValue(document.querySelector("select")!, "tea");
    expect([itemInput(0).value, quantityInput(0).value]).toEqual(["", ""]);
    setLine(0, "straw", "1");
    await save();
    expect(saveOf[kind]).toHaveBeenCalledExactlyOnceWith({
      ...ownPayload[kind],
      ...emptyDetails,
      [`${kind}Id`]: "tea",
      ingredients: [line("straw", 1, "piece")],
    });
  });

  test("stays open and says why saving failed", async () => {
    saveOf[kind].mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Invalid item" } }) });
    render(editor(kind, latte));
    setLine(0, "straw", "1");
    await save();
    expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Invalid item", { variant: "error" });
    saveOf[kind].mockReturnValue({ unwrap: () => Promise.reject({}) });
    await save();
    expect(enqueueSnackbar).toHaveBeenLastCalledWith(
      kind === "dish" ? "Failed to save recipe" : "Failed to save topping recipe",
      { variant: "error" }
    );
    expect(quantityInput(0).value).toBe("1");
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("a dish with sizes", () => {
  test("starts with one line per size, and saves the costs of each", async () => {
    recipes.tea = failed(404);
    render(editor("dish", sizedTea));
    expect(shownText()).toContain("This dish has size variants. Define storage items for each size separately.");
    expect(screen.getByRole("heading", { name: "Medium Size" })).toBeTruthy();
    setLine(0, "oat", "100");
    addLine(1);
    setLine(1, "oat", "0.2", "box");
    setLine(2, "straw", "1");
    setValue(fieldOf("Other cost (cup, labor, etc.)", 1), "2000");
    expect(shownText()).toContain("Total for Medium3.500 ₫");
    expect(shownText()).toContain("Total for Large9.501 ₫");
    expect(shownText()).toContain("Estimated cost by sizeMedium3.500 ₫Large9.501 ₫");
    await save();
    expect(saveDish).toHaveBeenCalledExactlyOnceWith({
      ...emptyDetails,
      dishId: "tea",
      ingredients: [],
      sizeVariantRecipes: [
        { size: "Medium", totalIngredientCost: 0, otherCost: 0, ingredients: [line("oat", 100, "ml")] },
        {
          size: "Large",
          totalIngredientCost: 0,
          otherCost: 2000,
          ingredients: [line("oat", 0.2, "box"), line("straw", 1, "piece")],
        },
      ],
    });
  });

  const stored = {
    dishId: { _id: "tea" },
    // Lines from before the dish had sizes. They are not shown.
    ingredients: [storedLine(straw, 7, "piece", "old")],
    otherCost: 5000,
    sizeVariantRecipes: [
      { size: "Medium", totalIngredientCost: 3500, otherCost: 1000, ingredients: [storedLine(oatMilk, 100, "ml", "warm")] },
      { size: "Large", totalIngredientCost: 7000, otherCost: 0, ingredients: [storedLine(oatMilk, 200, "ml")] },
    ],
    servings: 1,
  };
  const payload = {
    ...emptyDetails,
    dishId: "tea",
    ingredients: [line("straw", 7, "piece", "old")],
    otherCost: 5000,
  };
  const medium = { size: "Medium", totalIngredientCost: 3500, otherCost: 1000 };
  const large = { size: "Large", totalIngredientCost: 7000, otherCost: 0 };

  test("saves an unchanged recipe with its hidden base lines", async () => {
    recipes.tea = loaded(stored);
    render(editor("dish", sizedTea));
    expect(shownText()).toContain("Estimated cost by sizeMedium4.500 ₫Large7.000 ₫");
    await save();
    expect(saveDish).toHaveBeenCalledExactlyOnceWith({
      ...payload,
      sizeVariantRecipes: [
        { ...medium, ingredients: [line("oat", 100, "ml", "warm")] },
        { ...large, ingredients: [line("oat", 200, "ml")] },
      ],
    });
  });

  test("changes only the lines of one size, which may stay without any", async () => {
    recipes.tea = loaded(stored);
    render(editor("dish", sizedTea));
    addLine(1);
    setLine(2, "straw", "1");
    removeLine(0);
    expect([itemInput(0).value, quantityInput(0).value]).toEqual(["Oat milk (OAT)", "200"]);
    await save();
    expect(saveDish).toHaveBeenCalledExactlyOnceWith({
      ...payload,
      sizeVariantRecipes: [
        { ...medium, ingredients: [] },
        { ...large, ingredients: [line("oat", 200, "ml"), line("straw", 1, "piece")] },
      ],
    });
  });

  test("edits the base recipe when the dish has no sizes any more, and keeps the old sizes", async () => {
    recipes.tea = loaded(stored);
    render(editor("dish", tea));
    expect(shownText()).not.toContain("Medium");
    expect([itemInput(0).value, quantityInput(0).value]).toEqual(["Straw (STRAW)", "7"]);
    setValue(quantityInput(0), "8");
    await save();
    expect(saveDish).toHaveBeenCalledExactlyOnceWith({
      ...payload,
      ingredients: [line("straw", 8, "piece", "old")],
      sizeVariantRecipes: [
        { ...medium, ingredients: [line("oat", 100, "ml", "warm")] },
        { ...large, ingredients: [line("oat", 200, "ml")] },
      ],
    });
  });

  test("needs a line in at least one size", async () => {
    render(editor("dish", sizedTea));
    removeLine(0);
    removeLine(0);
    await save();
    expect(saveDish).not.toHaveBeenCalled();
    addLine(0);
    setLine(0, "straw", "1");
    await save();
    expect(saveDish).toHaveBeenCalledOnce();
  });
});

test("only a topping shows its food cost, and only with a price", async () => {
  render(editor("topping", latte));
  setLine(0, "matcha", "0.01");
  setValue(fieldOf("Other cost (cup, labor, packaging, etc.)"), "1000");
  expect(shownText()).toContain("Food cost: 22.0% of selling price");
  expect(screen.queryByText("Notes")).toBeNull();
  cleanup();
  render(editor("topping", tea));
  expect(shownText()).not.toContain("Food cost");
  cleanup();
  render(editor("dish", latte));
  expect(shownText()).not.toContain("Food cost");
  expect(shownText()).toContain("Other cost covers items not in storage, such as cups, lids, labor, or packaging.");
});

test("a dish has notes", async () => {
  render(editor("dish", latte));
  setLine(0, "straw", "1");
  setValue(fieldOf("Notes"), "Serve cold");
  await save();
  expect(saveDish).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ notes: "Serve cold" }));
});

// From here on: rules that the form did not have before.

const LINE_ITEM_ERROR = "Choose a storage item or remove this line";

test.each<RecipeKind>(["dish", "topping"])("shows each error of a %s recipe at its field", async (kind) => {
  render(editor(kind, latte));
  setValue(fieldOf(kind === "dish" ? "Servings" : "Servings per batch"), "2.5");
  setValue(fieldOf("Other cost (cup, labor, packaging, etc.)"), "1500");
  await save();
  for (const message of [
    LINE_ITEM_ERROR,
    "Enter a quantity",
    "Servings must be a whole number",
    "Other cost must be a multiple of 1000",
  ]) {
    expect(screen.getByText(message)).toBeTruthy();
  }
  expect(itemInput(0).getAttribute("aria-invalid")).toBe("true");
  setLine(0, "straw", "0");
  await screen.findByText("Quantity must be greater than 0");
  expect(screen.queryByText(LINE_ITEM_ERROR)).toBeNull();
  expect(enqueueSnackbar).not.toHaveBeenCalled();
});

test("forgets the error about missing lines when one is added, also to a size", async () => {
  const error = "Please add at least one storage item with quantity";
  render(editor("topping", latte));
  removeLine(0);
  await save();
  expect(screen.getByText(error)).toBeTruthy();
  addLine();
  expect(screen.queryByText(error)).toBeNull();
  cleanup();

  render(editor("dish", sizedTea));
  removeLine(0);
  removeLine(0);
  await save();
  expect(screen.getByText(error)).toBeTruthy();
  addLine(1);
  expect(screen.queryByText(error)).toBeNull();
});

test("a line without an item stops the save, also when another line is complete", async () => {
  render(editor("dish", sizedTea));
  setLine(0, "oat", "100");
  await save();
  expect(screen.getAllByText(LINE_ITEM_ERROR)).toHaveLength(1);
  removeLine(1);
  await save();
  expect(saveDish).toHaveBeenCalledOnce();
});

test("keeps an inactive item with its name and cost, but does not offer it to other lines", async () => {
  recipes.latte = loaded({ ingredients: [storedLine(oldSyrup, 0.02, "liter")] });
  render(editor("topping", latte));
  expect(queries.items).toHaveBeenLastCalledWith({ isActive: "all", limit: 1000 });
  expect(itemInput(0).value).toBe("Old syrup (SYRUP)");
  expect(screen.getByText("This storage item is inactive")).toBeTruthy();
  expect(lineCosts()).toEqual(["4.000 ₫"]);
  addLine();
  setValue(itemInput(1), "syrup");
  expect(screen.getByText("No storage items found")).toBeTruthy();
  removeLine(1);
  await save();
  expect(saveTopping).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ ingredients: [line("syrup", 0.02, "liter")] })
  );
});

test("keeps a line whose item is gone until the user decides", async () => {
  recipes.latte = loaded({
    ingredients: [{ ...storedLine(straw, 2, "piece"), storageItemId: null }, storedLine(oatMilk, 100, "ml")],
  });
  render(editor("dish", latte));
  expect([itemInput(0).value, quantityInput(0).value]).toEqual(["", "2"]);
  await save();
  expect(saveDish).not.toHaveBeenCalled();
  expect(screen.getByText(LINE_ITEM_ERROR)).toBeTruthy();
  removeLine(0);
  await save();
  expect(saveDish).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ ingredients: [line("oat", 100, "ml")] })
  );
});

test("saves stored numbers that cannot be typed when they are unchanged", async () => {
  recipes.latte = loaded({ ingredients: [storedLine(matcha, 0.005, "kg")], otherCost: 1500 });
  render(editor("dish", latte));
  await save();
  expect(saveDish).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ ingredients: [line("matcha", 0.005, "kg")], otherCost: 1500 })
  );
});

test("cannot save before the recipe is known", async () => {
  recipes.latte = { isLoading: true, isFetching: true, data: { ingredients: [] } };
  const { rerender } = render(editor("dish", latte));
  expect(screen.getByText("Loading recipe...")).toBeTruthy();
  await save();
  recipes.latte = failed(500);
  rerender(editor("dish", latte));
  expect(screen.getByText(/The recipe could not be loaded/)).toBeTruthy();
  await save();
  expect(saveDish).not.toHaveBeenCalled();

  recipes.latte = loaded({ ingredients: [storedLine(straw, 1, "piece")] });
  rerender(editor("dish", latte));
  expect(itemInput(0).value).toBe("Straw (STRAW)");
});

test("shows the names when the storage items load after the recipe", () => {
  recipes.latte = loaded({ ingredients: [storedLine(matcha, 5, "g")] });
  queries.items.mockReturnValue({});
  const { rerender } = render(editor("dish", latte));
  queries.items.mockReturnValue(loaded([matcha]));
  rerender(editor("dish", latte));
  expect([itemInput(0).value, unitSelect(0).value]).toEqual(["Matcha (MATCHA)", "g"]);
  expect(lineCosts()).toEqual(["5.000 ₫"]);
});

test("moves the focus to the next line, or to the button that adds one, after a removal", () => {
  render(editor("dish", latte));
  addLine();
  removeLine(0);
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Remove line 1" }));
  removeLine(0);
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Add storage item" }));
});

test("starts empty again after it was closed", () => {
  const { rerender } = render(editor("dish", latte));
  setLine(0, "straw", "4");
  rerender(<RecipeEditor isOpen={false} onClose={onClose} kind="dish" record={null} />);
  expect(screen.queryByRole("dialog")).toBeNull();
  rerender(editor("dish", latte));
  expect([itemInput(0).value, quantityInput(0).value]).toEqual(["", ""]);
});

test("says which sizes start with a copy of the base recipe", async () => {
  recipes.tea = loaded({
    ingredients: [storedLine(straw, 2, "piece")],
    sizeVariantRecipes: [{ size: "Medium", ingredients: [storedLine(oatMilk, 100, "ml")] }],
  });
  render(editor("dish", sizedTea));
  expect(screen.getAllByText(/were copied from the base recipe/)).toHaveLength(1);
  expect([itemInput(1).value, quantityInput(1).value]).toEqual(["Straw (STRAW)", "2"]);
  expect(shownText()).toContain("Total for Large1.001 ₫");
  await save();
  expect(saveDish).toHaveBeenCalledOnce();
});

test("takes over a recipe that changes on the server, but not once the user has typed", async () => {
  recipes.latte = loaded({ ingredients: [storedLine(straw, 1, "piece")], notes: "One" });
  const { rerender } = render(editor("dish", latte));
  recipes.latte = loaded({ ingredients: [storedLine(straw, 2, "piece")], notes: "Two" });
  rerender(editor("dish", latte));
  expect([quantityInput(0).value, fieldOf("Notes").value]).toEqual(["2", "Two"]);

  addLine();
  setLine(1, "oat", "50");
  recipes.latte = loaded({ ingredients: [storedLine(matcha, 9, "kg")], notes: "Three" });
  rerender(editor("dish", latte));
  await save();
  expect(saveDish).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ ingredients: [line("straw", 2, "piece"), line("oat", 50, "ml")], notes: "Two" })
  );
});

test("keeps what is typed in a new recipe when another one was made elsewhere", async () => {
  const { rerender } = render(editor("dish", latte));
  setLine(0, "straw", "4");
  setValue(fieldOf("Notes"), "Mine");
  recipes.latte = loaded({ ingredients: [storedLine(matcha, 9, "kg")], notes: "Theirs" });
  rerender(editor("dish", latte));
  expect([quantityInput(0).value, fieldOf("Notes").value]).toEqual(["4", "Mine"]);
  await save();
  expect(saveDish).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ ingredients: [line("straw", 4, "piece")], notes: "Mine" })
  );
});

const refetching = (result: object): object => ({ ...result, isFetching: true, isSuccess: false, isError: false });

test.each([
  ["a stored recipe", loaded({ ingredients: [storedLine(straw, 1, "piece")] })],
  ["no recipe", failed(404)],
])("keeps the fields while %s is fetched again, and when that fails", async (_name, known) => {
  recipes.latte = known;
  const { rerender } = render(editor("dish", latte));
  setLine(0, "straw", "4");
  recipes.latte = refetching(known);
  rerender(editor("dish", latte));
  expect(quantityInput(0).value).toBe("4");
  recipes.latte = { ...known, ...failed(500) };
  rerender(editor("dish", latte));
  expect(quantityInput(0).value).toBe("4");
  await save();
  expect(saveDish).toHaveBeenCalledOnce();
});

test("loads the recipe of another record before it can be edited", () => {
  recipes.tea = refetching(failed(404));
  const { rerender } = render(editor("dish", null));
  const select = screen.getByLabelText(/Select Dish/);
  setValue(select, "latte");
  setLine(0, "straw", "4");
  setValue(select, "tea");
  expect(screen.getByText("Loading recipe...")).toBeTruthy();
  recipes.tea = loaded({ ingredients: [storedLine(oatMilk, 7, "ml")] });
  rerender(editor("dish", null));
  expect([itemInput(0).value, quantityInput(0).value]).toEqual(["Oat milk (OAT)", "7"]);
});

test("does not show an old recipe from the cache as the current one", () => {
  recipes.latte = refetching(loaded({ ingredients: [storedLine(straw, 1, "piece")] }));
  render(editor("dish", latte));
  expect(screen.getByText("Loading recipe...")).toBeTruthy();
});

test("cannot choose another record while saving", async () => {
  let fail = (): void => undefined;
  saveDish.mockReturnValue({ unwrap: () => new Promise((_resolve, reject) => (fail = () => reject(new Error("No")))) });
  render(editor("dish", null));
  const select = screen.getByLabelText<HTMLSelectElement>(/Select Dish/);
  setValue(select, "latte");
  setLine(0, "straw", "1");
  await save();
  expect(select.disabled).toBe(true);
  await act(async () => fail());
  expect(select.disabled).toBe(false);
});
