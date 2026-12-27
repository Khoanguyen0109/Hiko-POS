import type { ReactElement } from "react";
import { MdPayments, MdPieChart } from "react-icons/md";
import { formatVND } from "@/shared/lib/money";
import type { RecipeSizeTotal, RecipesTab } from "./useRecipesData";

interface RecipeSummaryCardsProps {
  activeTab: RecipesTab;
  averageFoodCost: { value: number | null; sampleCount: number; recipeCount: number };
  mediumTotalCost: RecipeSizeTotal;
  largeTotalCost: RecipeSizeTotal;
}

/** The average food cost card, plus the medium/large total cost cards when the dishes tab is active. */
export const RecipeSummaryCards = ({
  activeTab,
  averageFoodCost,
  mediumTotalCost,
  largeTotalCost,
}: RecipeSummaryCardsProps): ReactElement => (
  <div className="mb-4 flex flex-wrap gap-3">
    <div className="min-w-[220px] flex-1 rounded-lg border border-line bg-surface-input p-4 sm:max-w-xs sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <MdPieChart className="text-xl text-brand sm:text-2xl" />
        <span className="text-xs text-content-muted sm:text-sm">
          {activeTab === "dishes" ? "Dishes" : "Toppings"}
        </span>
      </div>
      <h3 className="mb-1 text-lg font-bold text-content sm:text-2xl">
        {averageFoodCost.value !== null ? `${averageFoodCost.value.toFixed(1)}%` : "—"}
      </h3>
      <p className="text-xs text-content-muted sm:text-sm">Avg food cost</p>
      {averageFoodCost.sampleCount > 0 ? (
        <p className="mt-2 text-xs text-content-subtle">
          {averageFoodCost.recipeCount} recipe
          {averageFoodCost.recipeCount === 1 ? "" : "s"}
          {averageFoodCost.sampleCount !== averageFoodCost.recipeCount
            ? ` · ${averageFoodCost.sampleCount} sizes`
            : ""}
        </p>
      ) : null}
    </div>

    {activeTab === "dishes" ? (
      <>
        <div className="min-w-[220px] flex-1 rounded-lg border border-line bg-surface-input p-4 sm:max-w-xs sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <MdPayments className="text-xl text-blue-400 sm:text-2xl" />
            <span className="text-xs text-content-muted sm:text-sm">Medium</span>
          </div>
          <h3 className="mb-1 text-lg font-bold text-content sm:text-2xl">
            {mediumTotalCost.total !== null ? formatVND(mediumTotalCost.total) : "—"}
          </h3>
          <p className="text-xs text-content-muted sm:text-sm">Total recipe cost (M)</p>
          {mediumTotalCost.recipeCount > 0 ? (
            <p className="mt-2 text-xs text-content-subtle">
              {mediumTotalCost.recipeCount} recipe
              {mediumTotalCost.recipeCount === 1 ? "" : "s"}
            </p>
          ) : null}
        </div>

        <div className="min-w-[220px] flex-1 rounded-lg border border-line bg-surface-input p-4 sm:max-w-xs sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <MdPayments className="text-xl text-purple-400 sm:text-2xl" />
            <span className="text-xs text-content-muted sm:text-sm">Large</span>
          </div>
          <h3 className="mb-1 text-lg font-bold text-content sm:text-2xl">
            {largeTotalCost.total !== null ? formatVND(largeTotalCost.total) : "—"}
          </h3>
          <p className="text-xs text-content-muted sm:text-sm">Total recipe cost (L)</p>
          {largeTotalCost.recipeCount > 0 ? (
            <p className="mt-2 text-xs text-content-subtle">
              {largeTotalCost.recipeCount} recipe
              {largeTotalCost.recipeCount === 1 ? "" : "s"}
            </p>
          ) : null}
        </div>
      </>
    ) : null}
  </div>
);
