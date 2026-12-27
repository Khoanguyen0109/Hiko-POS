import type { ReactElement } from "react";
import { MdEdit, MdLocalOffer } from "react-icons/md";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/shared/LoadingState";
import { cn } from "@/shared/lib/cn";
import { formatInstant } from "@/shared/lib/date";
import { formatVND } from "@/shared/lib/money";
import { getRecipeTotalCost } from "@/utils/recipeCost";
import type { RecipeListTopping, ToppingRecipeListItem } from "@/types/recipe";
import { getRecipeTopping, getToppingFoodCostPercent } from "./recipeListCosts";

const thClass = "px-4 py-3 text-left text-xs font-medium text-content-muted uppercase tracking-wider";
const tdClass = "px-4 py-3 text-sm text-content whitespace-nowrap";

interface ToppingRecipeTableProps {
  recipes: ToppingRecipeListItem[];
  loading: boolean;
  onEdit: (topping: RecipeListTopping) => void;
}

/** The topping recipes table, with its own loading and empty states. */
export const ToppingRecipeTable = ({ recipes, loading, onEdit }: ToppingRecipeTableProps): ReactElement => {
  if (loading) return <LoadingState message="Loading topping recipes..." />;
  if (recipes.length === 0) {
    return <EmptyState icon={MdLocalOffer} message="No topping recipes found. Create one from a topping." />;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[800px]">
        <thead className="bg-surface-input">
          <tr>
            <th className={thClass}>Topping</th>
            <th className={thClass}>Lines</th>
            <th className={thClass}>Recipe cost</th>
            <th className={thClass}>Food cost %</th>
            <th className={thClass}>Updated</th>
            <th className={`${thClass} text-right`}>Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {recipes.map((recipe) => {
            const topping = getRecipeTopping(recipe);
            const foodCostPercent = getToppingFoodCostPercent(recipe);

            return (
              <tr key={recipe._id} className="bg-surface-raised hover:bg-surface-input transition-colors">
                <td className={tdClass}>
                  <span className="font-medium">{topping?.name ?? "Unknown topping"}</span>
                </td>
                <td className={tdClass}>{recipe.ingredients?.length ?? 0}</td>
                <td className={cn(tdClass, "text-brand font-semibold")}>
                  {formatVND(getRecipeTotalCost(recipe.totalIngredientCost ?? 0, recipe.otherCost))}
                </td>
                <td className={tdClass}>{foodCostPercent !== null ? `${foodCostPercent.toFixed(1)}%` : "—"}</td>
                <td className={tdClass}>
                  {recipe.lastCostUpdate ? formatInstant(recipe.lastCostUpdate, "numeric") : "—"}
                </td>
                <td className={`${tdClass} text-right`}>
                  <button
                    type="button"
                    onClick={() => {
                      if (topping) onEdit(topping);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-purple-900/30 text-purple-400 hover:bg-purple-900/50 border border-purple-800 rounded transition-colors"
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
