import { findItem } from "@/components/storage/storageFormUtils";
import type { StorageItem } from "@/types/storage";
import { calculateRecipeLineCost } from "@/utils/recipeCost";
import type { RecipeLineInput } from "./recipeSchema";

/** For use while typing: an empty or invalid number counts as 0. */
export const toAmount = (text: string): number => Number(text) || 0;

export const getLineCost = ({ storageItemId, quantity, unit }: RecipeLineInput, items: readonly StorageItem[]): number =>
  calculateRecipeLineCost(toAmount(quantity), unit, findItem(items, storageItemId));

export const getLinesCost = (lines: readonly RecipeLineInput[], items: readonly StorageItem[]): number =>
  lines.reduce((total, line) => total + getLineCost(line, items), 0);
