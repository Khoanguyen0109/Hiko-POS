import { useMemo } from "react";
import {
  useGetAllRecipesQuery,
  useGetAllToppingRecipesQuery,
  useGetCategoriesQuery,
  useRecalculateAllCostsMutation,
  useRecalculateAllToppingCostsMutation,
} from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useNotify } from "@/shared/hooks/useNotify";
import { DISH_SIZE } from "@/constants/order";
import type { Category } from "@/types/category";
import type { DishRecipe, ToppingRecipeListItem } from "@/types/recipe";
import {
  getAverageDishFoodCost,
  getAverageToppingFoodCost,
  getFoodCostByCategory,
  getSizeTotalCostSummary,
} from "./recipeListCosts";
import type { CategoryFoodCost } from "./recipeListCosts";

export type RecipesTab = "dishes" | "toppings";

interface QueryError {
  data?: string;
}

interface QueryResult {
  data?: unknown;
  isLoading: boolean;
  error?: QueryError;
}

export interface RecipeSizeTotal {
  total: number | null;
  recipeCount: number;
}

export interface RecipesData {
  dishRecipes: DishRecipe[];
  toppingRecipes: ToppingRecipeListItem[];
  loading: boolean;
  error: string | null;
  averageFoodCost: { value: number | null; sampleCount: number; recipeCount: number };
  mediumTotalCost: RecipeSizeTotal;
  largeTotalCost: RecipeSizeTotal;
  foodCostByCategory: CategoryFoodCost[];
  recalculateAll: () => Promise<void>;
}

/** The queries, mutations and derived numbers of the recipes page, for the given tab and search text. */
export const useRecipesData = (activeTab: RecipesTab, search: string): RecipesData => {
  const notify = useNotify();
  const {
    data: dishResult,
    isLoading: dishLoading,
    error: dishError,
  } = useGetAllRecipesQuery({ limit: 100 }) as QueryResult;
  const {
    data: toppingResult,
    isLoading: toppingLoading,
    error: toppingError,
  } = useGetAllToppingRecipesQuery({ limit: 100 }) as QueryResult;
  const { data: categoriesResult } = useGetCategoriesQuery(undefined) as QueryResult;
  const [recalculateAllCosts] = useRecalculateAllCostsMutation();
  const [recalculateAllToppingCosts] = useRecalculateAllToppingCostsMutation();

  const dishRecipes = unwrapList(dishResult) as DishRecipe[];
  const toppingRecipes = unwrapList(toppingResult) as ToppingRecipeListItem[];
  const categories = unwrapList(categoriesResult) as Category[];

  const categoryById = useMemo(
    () => new Map(categories.map((category) => [String(category._id), category])),
    [categories]
  );

  const filteredDishRecipes = useMemo(() => {
    if (!search.trim()) return dishRecipes;
    const query = search.trim().toLowerCase();
    return dishRecipes.filter((recipe) => recipe.dishId?.name?.toLowerCase().includes(query));
  }, [dishRecipes, search]);

  const filteredToppingRecipes = useMemo(() => {
    if (!search.trim()) return toppingRecipes;
    const query = search.trim().toLowerCase();
    return toppingRecipes.filter((recipe) => recipe.toppingId?.name?.toLowerCase().includes(query));
  }, [toppingRecipes, search]);

  const averageFoodCost = useMemo(
    () =>
      activeTab === "dishes"
        ? getAverageDishFoodCost(filteredDishRecipes)
        : getAverageToppingFoodCost(filteredToppingRecipes),
    [activeTab, filteredDishRecipes, filteredToppingRecipes]
  );

  const mediumTotalCost = useMemo(
    () =>
      activeTab === "dishes"
        ? getSizeTotalCostSummary(filteredDishRecipes, DISH_SIZE.MEDIUM)
        : { total: null, recipeCount: 0 },
    [activeTab, filteredDishRecipes]
  );

  const largeTotalCost = useMemo(
    () =>
      activeTab === "dishes"
        ? getSizeTotalCostSummary(filteredDishRecipes, DISH_SIZE.LARGE)
        : { total: null, recipeCount: 0 },
    [activeTab, filteredDishRecipes]
  );

  const foodCostByCategory = useMemo(
    () => (activeTab === "dishes" ? getFoodCostByCategory(filteredDishRecipes, categoryById) : []),
    [activeTab, filteredDishRecipes, categoryById]
  );

  const recalculateAll = async (): Promise<void> => {
    try {
      if (activeTab === "dishes") {
        const result = await recalculateAllCosts(undefined).unwrap();
        notify.success((result as { message?: string } | undefined)?.message ?? "Dish costs recalculated");
      } else {
        const result = await recalculateAllToppingCosts(undefined).unwrap();
        notify.success((result as { message?: string } | undefined)?.message ?? "Topping costs recalculated");
      }
    } catch (err) {
      notify.error(err, "Failed to recalculate costs");
    }
  };

  const loading = activeTab === "dishes" ? dishLoading : toppingLoading;
  const rawError = activeTab === "dishes" ? dishError : toppingError;
  const fallbackMessage = activeTab === "dishes" ? "Failed to load recipes" : "Failed to load topping recipes";
  const error = rawError ? (rawError.data ?? fallbackMessage) : null;

  return {
    dishRecipes: filteredDishRecipes,
    toppingRecipes: filteredToppingRecipes,
    loading,
    error,
    averageFoodCost,
    mediumTotalCost,
    largeTotalCost,
    foodCostByCategory,
    recalculateAll,
  };
};
