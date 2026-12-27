import type { ReactElement } from "react";
import { MdPieChart } from "react-icons/md";
import { formatVND } from "@/shared/lib/money";
import type { CategoryFoodCost } from "./recipeListCosts";

interface FoodCostByCategoryGridProps {
  entries: CategoryFoodCost[];
}

/** The average recipe cost and food cost percent per dish category. Empty when there is nothing to show. */
export const FoodCostByCategoryGrid = ({ entries }: FoodCostByCategoryGridProps): ReactElement | null => {
  if (entries.length === 0) return null;

  return (
    <div className="mb-4">
      <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-content-muted">
        Food cost by category
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {entries.map((entry) => (
          <div key={entry.category} className="rounded-lg border border-line bg-surface-input p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium text-content">{entry.category}</span>
              <MdPieChart className="shrink-0 text-base text-brand" />
            </div>
            <p className="text-lg font-bold text-brand sm:text-xl">
              {entry.avgRecipeCost !== null ? formatVND(entry.avgRecipeCost) : "—"}
            </p>
            <p className="mt-1 text-xs text-content-muted">Avg recipe cost</p>
            <p className="mt-2 text-sm font-semibold text-content">
              {entry.avgFoodCost !== null ? `${entry.avgFoodCost.toFixed(1)}%` : "—"}
              <span className="ml-1 text-xs font-normal text-content-subtle">food cost</span>
            </p>
            <p className="mt-1 text-xs text-content-subtle">
              {entry.recipeCount} recipe{entry.recipeCount === 1 ? "" : "s"}
              {entry.sampleCount !== entry.recipeCount ? ` · ${entry.sampleCount} sizes` : ""}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
