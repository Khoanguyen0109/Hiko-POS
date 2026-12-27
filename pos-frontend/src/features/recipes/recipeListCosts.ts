import type { DishSize } from "@/constants/order";
import { getRecipeTotalCost } from "@/utils/recipeCost";
import type { Category } from "@/types/category";
import type { DishRecipe, RecipeListDish, RecipeListTopping, SizeRecipe, ToppingRecipeListItem } from "@/types/recipe";

/** The dish of a dish recipe, or null when it was deleted. */
export const getRecipeDish = (recipe: DishRecipe): RecipeListDish | null => recipe.dishId;

/** The topping of a topping recipe, or null when it was deleted. */
export const getRecipeTopping = (recipe: ToppingRecipeListItem): RecipeListTopping | null => recipe.toppingId;

/** The stored sizes, unless the dish no longer has sizes; then its base recipe counts. */
export const getSizeRecipes = (recipe: DishRecipe): SizeRecipe[] => {
  const dish = getRecipeDish(recipe);
  const hasSizes = !dish || (dish.hasSizeVariants === true && (dish.sizeVariants?.length ?? 0) > 0);
  return hasSizes ? (recipe.sizeVariantRecipes ?? []) : [];
};

/** The number of ingredient lines of a dish recipe, counting every size. */
export const getDishLineCount = (recipe: DishRecipe): number => {
  const sizeRecipes = getSizeRecipes(recipe);
  if (sizeRecipes.length > 0) {
    return sizeRecipes.reduce((total, variant) => total + (variant.ingredients?.length ?? 0), 0);
  }
  return recipe.ingredients?.length ?? 0;
};

/** The recipe cost of a dish, as one amount or a range across its sizes. */
export const getDishRecipeCostSummary = (recipe: DishRecipe): { min: number; max: number } => {
  const sizeRecipes = getSizeRecipes(recipe);
  if (sizeRecipes.length > 0) {
    const costs = sizeRecipes.map((variant) => getRecipeTotalCost(variant.totalIngredientCost ?? 0, variant.otherCost));
    return { min: Math.min(...costs), max: Math.max(...costs) };
  }
  const cost = getRecipeTotalCost(recipe.totalIngredientCost ?? 0, recipe.otherCost);
  return { min: cost, max: cost };
};

const collectDishFoodCostPercents = (recipe: DishRecipe): number[] => {
  const dish = getRecipeDish(recipe);
  if (!dish) return [];

  if (dish.hasSizeVariants === true && (dish.sizeVariants?.length ?? 0) > 0) {
    return (dish.sizeVariants ?? [])
      .map((variant) => {
        const recipeVariant = recipe.sizeVariantRecipes?.find((entry) => entry.size === variant.size);
        const cost = getRecipeTotalCost(recipeVariant?.totalIngredientCost ?? 0, recipeVariant?.otherCost);
        return variant.price > 0 ? (cost / variant.price) * 100 : null;
      })
      .filter((value): value is number => value !== null);
  }

  const cost = getRecipeTotalCost(recipe.totalIngredientCost ?? 0, recipe.otherCost);
  const price = dish.price ?? 0;
  return price > 0 ? [(cost / price) * 100] : [];
};

const collectDishRecipeCosts = (recipe: DishRecipe): number[] => {
  const dish = getRecipeDish(recipe);
  if (!dish) return [];

  if (dish.hasSizeVariants === true && (dish.sizeVariants?.length ?? 0) > 0) {
    return (dish.sizeVariants ?? [])
      .map((variant) => {
        const recipeVariant = recipe.sizeVariantRecipes?.find((entry) => entry.size === variant.size);
        if (!recipeVariant) return null;
        return getRecipeTotalCost(recipeVariant.totalIngredientCost ?? 0, recipeVariant.otherCost);
      })
      .filter((value): value is number => value !== null);
  }

  return [getRecipeTotalCost(recipe.totalIngredientCost ?? 0, recipe.otherCost)];
};

const collectToppingFoodCostPercents = (recipe: ToppingRecipeListItem): number[] => {
  const topping = getRecipeTopping(recipe);
  if (!topping?.price) return [];
  const cost = getRecipeTotalCost(recipe.totalIngredientCost ?? 0, recipe.otherCost);
  return [(cost / topping.price) * 100];
};

const average = (values: number[]): number | null =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;

/** The average food cost percent of dish recipes, and how many recipes and sizes it covers. */
export const getAverageDishFoodCost = (
  recipes: DishRecipe[]
): { value: number | null; sampleCount: number; recipeCount: number } => {
  const percents = recipes.flatMap(collectDishFoodCostPercents);
  return { value: average(percents), sampleCount: percents.length, recipeCount: recipes.length };
};

/** The average food cost percent of topping recipes, and how many it covers. */
export const getAverageToppingFoodCost = (
  recipes: ToppingRecipeListItem[]
): { value: number | null; sampleCount: number; recipeCount: number } => {
  const percents = recipes.flatMap(collectToppingFoodCostPercents);
  return { value: average(percents), sampleCount: percents.length, recipeCount: recipes.length };
};

/** The food cost percent of one dish recipe, as a formattable range. */
export const getDishFoodCostPercents = (recipe: DishRecipe): number[] => collectDishFoodCostPercents(recipe);

/** The food cost percent of one topping recipe. */
export const getToppingFoodCostPercent = (recipe: ToppingRecipeListItem): number | null => {
  const percents = collectToppingFoodCostPercents(recipe);
  return percents.length > 0 ? percents[0] : null;
};

const getVariantTotalCost = (recipe: DishRecipe, size: DishSize): number | null => {
  const dish = getRecipeDish(recipe);
  if (dish && !dish.sizeVariants?.some((entry) => entry.size === size)) return null;
  const variant = getSizeRecipes(recipe).find((entry) => entry.size === size);
  if (!variant) return null;
  return getRecipeTotalCost(variant.totalIngredientCost ?? 0, variant.otherCost);
};

/** The total recipe cost of a size, across the dishes that have it, and how many dishes that is. */
export const getSizeTotalCostSummary = (
  recipes: DishRecipe[],
  size: DishSize
): { total: number | null; recipeCount: number } => {
  const costs = recipes
    .map((recipe) => getVariantTotalCost(recipe, size))
    .filter((cost): cost is number => cost !== null);

  if (costs.length === 0) return { total: null, recipeCount: 0 };
  return { total: costs.reduce((sum, cost) => sum + cost, 0), recipeCount: costs.length };
};

const getDishCategoryName = (dish: RecipeListDish, categoryById: Map<string, Category>): string => {
  if (!dish.category) return "Uncategorized";
  if (typeof dish.category === "object" && dish.category.name) return dish.category.name;
  const category = categoryById.get(String(dish.category));
  return category?.name ?? "Uncategorized";
};

export interface CategoryFoodCost {
  category: string;
  avgRecipeCost: number | null;
  avgFoodCost: number | null;
  recipeCount: number;
  sampleCount: number;
}

/** The average recipe cost and food cost percent of dish recipes, grouped by the dish's category. */
export const getFoodCostByCategory = (
  recipes: DishRecipe[],
  categoryById: Map<string, Category>
): CategoryFoodCost[] => {
  const buckets = new Map<string, { percents: number[]; costs: number[]; recipeCount: number }>();

  for (const recipe of recipes) {
    const dish = getRecipeDish(recipe);
    if (!dish) continue;

    const categoryName = getDishCategoryName(dish, categoryById);
    const percents = collectDishFoodCostPercents(recipe);
    const costs = collectDishRecipeCosts(recipe);
    if (percents.length === 0 && costs.length === 0) continue;

    const bucket = buckets.get(categoryName) ?? { percents: [], costs: [], recipeCount: 0 };
    bucket.percents.push(...percents);
    bucket.costs.push(...costs);
    bucket.recipeCount += 1;
    buckets.set(categoryName, bucket);
  }

  return [...buckets.entries()]
    .map(([category, { percents, costs, recipeCount }]) => ({
      category,
      avgRecipeCost: average(costs),
      avgFoodCost: average(percents),
      recipeCount,
      sampleCount: costs.length,
    }))
    .sort((a, b) => a.category.localeCompare(b.category, "vi"));
};
