import { skipToken } from "@reduxjs/toolkit/query/react";
import {
  useCreateOrUpdateRecipeMutation,
  useCreateOrUpdateToppingRecipeMutation,
  useGetDishesQuery,
  useGetRecipeByDishIdQuery,
  useGetStorageItemsQuery,
  useGetToppingRecipeByToppingIdQuery,
  useGetToppingsQuery,
} from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import type { Recipe, RecipeKind, RecipeRecord } from "@/types/recipe";
import type { StorageItem } from "@/types/storage";
import type { RecipePayload } from "./recipeSchema";

/** The part of a query result that says whether there is a recipe. */
interface RecipeQuery {
  /** Unlike `data`, never the recipe of the record that was chosen before. */
  currentData?: Recipe;
  isError?: boolean;
  error?: unknown;
}

const isNotFound = (error: unknown): boolean => (error as { status?: unknown } | undefined)?.status === 404;

interface RecipeQueries {
  items: StorageItem[];
  /** The stored recipe, or null when there is none, also while that is not known yet. */
  recipe: Recipe | null;
  status: "loading" | "failed" | "ready";
  save: (payload: RecipePayload) => Promise<unknown>;
}

/** The requests of the recipe editor. `recordId` is undefined until a dish or topping is chosen. */
export const useRecipeQueries = (kind: RecipeKind, recordId: string | undefined): RecipeQueries => {
  // Recipes can use items that are inactive now.
  const itemsQuery = useGetStorageItemsQuery({ isActive: "all", limit: 1000 });
  const dishRecipeQuery = useGetRecipeByDishIdQuery(kind === "dish" && recordId ? recordId : skipToken);
  const toppingRecipeQuery = useGetToppingRecipeByToppingIdQuery(
    kind === "topping" && recordId ? recordId : skipToken
  );
  const [saveDishRecipe] = useCreateOrUpdateRecipeMutation();
  const [saveToppingRecipe] = useCreateOrUpdateToppingRecipeMutation();

  const query = (kind === "dish" ? dishRecipeQuery : toppingRecipeQuery) as RecipeQuery;
  // A record without a recipe gives 404.
  const isMissing = query.isError === true && isNotFound(query.error);
  const recipe = isMissing ? null : (query.currentData ?? null);
  const unknownStatus = query.isError ? "failed" : "loading";

  return {
    items: unwrapList(itemsQuery.data) as StorageItem[],
    recipe,
    status: recipe || isMissing ? "ready" : unknownStatus,
    save: (payload) => (kind === "dish" ? saveDishRecipe(payload) : saveToppingRecipe(payload)).unwrap(),
  };
};

/** The dishes or toppings to choose from for a new recipe. */
export const useRecipeRecords = (kind: RecipeKind, isSkipped: boolean): RecipeRecord[] => {
  const dishesQuery = useGetDishesQuery(undefined, { skip: isSkipped || kind !== "dish" });
  const toppingsQuery = useGetToppingsQuery({}, { skip: isSkipped || kind !== "topping" });
  return unwrapList((kind === "dish" ? dishesQuery : toppingsQuery).data) as RecipeRecord[];
};
