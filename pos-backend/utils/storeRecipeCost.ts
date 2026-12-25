interface RecipeCostFields {
    totalIngredientCost?: number | null;
    otherCost?: number | null;
}

export interface StoreRecipeCost extends RecipeCostFields {
    sizeVariantRecipes?: Array<RecipeCostFields & { size: string }> | null;
}

interface CostedDish {
    cost: number;
    hasSizeVariants?: boolean;
    sizeVariants?: Array<{ size: string; cost: number }>;
}

function positiveTotal(fields: RecipeCostFields): number | null {
    const total = (fields.totalIngredientCost ?? 0) + (fields.otherCost ?? 0);
    return total > 0 ? total : null;
}

/** Cost from the store's own recipe, or null when the recipe does not cover this size. */
export function recipeCostForSize(
    recipe: StoreRecipeCost | null | undefined,
    size?: string | null
): number | null {
    if (!recipe) return null;

    const variants = recipe.sizeVariantRecipes ?? [];
    if (size && variants.length > 0) {
        const wanted = size.trim().toLowerCase();
        const match = variants.find((variant) => variant.size.toLowerCase() === wanted);
        return match ? positiveTotal(match) : null;
    }
    return positiveTotal(recipe);
}

export function applyRecipeCost<T extends CostedDish>(
    dish: T,
    recipe: StoreRecipeCost | null | undefined
): T {
    if (!recipe) return dish;
    return {
        ...dish,
        cost: recipeCostForSize(recipe) ?? dish.cost,
        ...(dish.sizeVariants
            ? {
                  sizeVariants: dish.sizeVariants.map((variant) => ({
                      ...variant,
                      cost: recipeCostForSize(recipe, variant.size) ?? variant.cost,
                  })),
              }
            : {}),
    };
}
