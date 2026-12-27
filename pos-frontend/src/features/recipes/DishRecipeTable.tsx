import type { ReactElement } from "react";
import { MdEdit, MdRestaurant } from "react-icons/md";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/shared/LoadingState";
import { cn } from "@/shared/lib/cn";
import { formatInstant } from "@/shared/lib/date";
import { formatVND } from "@/shared/lib/money";
import type { DishRecipe, RecipeListDish } from "@/types/recipe";
import { getDishFoodCostPercents, getDishLineCount, getDishRecipeCostSummary, getRecipeDish } from "./recipeListCosts";

const thClass = "px-4 py-3 text-left text-xs font-medium text-content-muted uppercase tracking-wider";
const tdClass = "px-4 py-3 text-sm text-content whitespace-nowrap";

const formatCostSummary = (recipe: DishRecipe): string => {
  const { min, max } = getDishRecipeCostSummary(recipe);
  return min === max ? formatVND(min) : `${formatVND(min)} - ${formatVND(max)}`;
};

const formatFoodCostPercent = (recipe: DishRecipe): string => {
  const percents = getDishFoodCostPercents(recipe);
  if (percents.length === 0) return "—";
  const min = Math.min(...percents);
  const max = Math.max(...percents);
  return min === max ? `${min.toFixed(1)}%` : `${min.toFixed(1)}% - ${max.toFixed(1)}%`;
};

interface DishRecipeTableProps {
  recipes: DishRecipe[];
  loading: boolean;
  onEdit: (dish: RecipeListDish) => void;
}

/** The dish recipes table, with its own loading and empty states. */
export const DishRecipeTable = ({ recipes, loading, onEdit }: DishRecipeTableProps): ReactElement => {
  if (loading) return <LoadingState message="Loading dish recipes..." />;
  if (recipes.length === 0) {
    return <EmptyState icon={MdRestaurant} message="No dish recipes found. Create one from a dish." />;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[800px]">
        <thead className="bg-surface-input">
          <tr>
            <th className={thClass}>Dish</th>
            <th className={thClass}>Lines</th>
            <th className={thClass}>Recipe cost</th>
            <th className={thClass}>Food cost %</th>
            <th className={thClass}>Updated</th>
            <th className={`${thClass} text-right`}>Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {recipes.map((recipe) => {
            const dish = getRecipeDish(recipe);

            return (
              <tr key={recipe._id} className="bg-surface-raised hover:bg-surface-input transition-colors">
                <td className={tdClass}>
                  <span className="font-medium">{dish?.name ?? "Unknown dish"}</span>
                </td>
                <td className={tdClass}>{getDishLineCount(recipe)}</td>
                <td className={cn(tdClass, "text-brand font-semibold")}>{formatCostSummary(recipe)}</td>
                <td className={tdClass}>{formatFoodCostPercent(recipe)}</td>
                <td className={tdClass}>
                  {recipe.lastCostUpdate ? formatInstant(recipe.lastCostUpdate, "numeric") : "—"}
                </td>
                <td className={`${tdClass} text-right`}>
                  <button
                    type="button"
                    onClick={() => {
                      if (dish) onEdit(dish);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-900/30 text-blue-400 hover:bg-blue-900/50 border border-blue-800 rounded transition-colors"
                  >
                    <MdEdit size={14} />
                    Edit
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
