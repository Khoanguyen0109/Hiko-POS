/** What a recipe belongs to. */
export type RecipeKind = "dish" | "topping";

/** The dish or topping of a recipe, as far as the editor needs it. */
export interface RecipeRecord {
  _id: string;
  name: string;
  price?: number;
  /** Only dishes have sizes. */
  hasSizeVariants?: boolean;
  sizeVariants?: { size: string }[];
}

/** How much of a storage item a recipe uses. */
export interface RecipeLine {
  /** An id, or populated. Null when the item no longer exists. */
  storageItemId: string | { _id: string; name?: string } | null;
  quantity: number;
  unit: string;
  notes?: string;
}

export interface SizeRecipe {
  size: string;
  ingredients: RecipeLine[];
  /** Calculated by the backend. */
  totalIngredientCost?: number;
  otherCost?: number;
}

/** Recipe of a dish or topping. The stores share its content, but each has its own storage items. */
export interface Recipe {
  _id: string;
  /** Used when the recipe has no sizes. */
  ingredients: RecipeLine[];
  /** Only for dishes. */
  sizeVariantRecipes?: SizeRecipe[];
  servings?: number;
  prepTime?: number;
  instructions?: string;
  notes?: string;
  otherCost?: number;
}

/** The dish of a recipe, as the recipe list shows it. Null when the dish was deleted. */
export interface RecipeListDish extends RecipeRecord {
  sizeVariants?: { size: string; price: number }[];
  /** An id, or populated with its name. */
  category?: string | { _id: string; name?: string };
}

/** The topping of a recipe, as the recipe list shows it. Null when the topping was deleted. */
export interface RecipeListTopping {
  _id: string;
  name: string;
  price?: number;
}

/** A dish recipe as `GET /api/recipe` returns it. */
export interface DishRecipe {
  _id: string;
  dishId: RecipeListDish | null;
  ingredients: RecipeLine[];
  sizeVariantRecipes?: SizeRecipe[];
  totalIngredientCost?: number;
  otherCost?: number;
  lastCostUpdate?: string;
}

/** A topping recipe as `GET /api/topping-recipe` returns it. */
export interface ToppingRecipeListItem {
  _id: string;
  toppingId: RecipeListTopping | null;
  ingredients: RecipeLine[];
  totalIngredientCost?: number;
  otherCost?: number;
  lastCostUpdate?: string;
}
