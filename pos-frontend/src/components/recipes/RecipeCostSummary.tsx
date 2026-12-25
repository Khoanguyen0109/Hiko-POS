import type { ReactElement, ReactNode } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { MdCalculate } from "react-icons/md";
import { formatVND } from "@/shared/lib/money";
import type { StorageItem } from "@/types/storage";
import { getLinesCost, toAmount } from "./recipeCosts";
import type { RecipeFormInput } from "./recipeSchema";

const CostRow = ({ label, cost }: { label: string; cost: number }): ReactElement => (
  <div className="flex items-center justify-between">
    <span className="text-content-muted text-sm">{label}</span>
    <span className="text-content font-medium">{formatVND(cost)}</span>
  </div>
);

interface RecipeCostSummaryProps {
  items: readonly StorageItem[];
  /** Shows the cost as a part of this price, if there is one. */
  sellingPrice?: number;
  hint?: ReactNode;
}

/** An estimate. The backend calculates the cost that it saves. */
export const RecipeCostSummary = ({ items, sellingPrice = 0, hint }: RecipeCostSummaryProps): ReactElement => {
  const { control } = useFormContext<RecipeFormInput>();
  const [hasSizes, sizes, ingredients, otherCostText, servingsText] = useWatch({
    control,
    name: ["hasSizes", "sizes", "ingredients", "otherCost", "servings"],
  });
  const ingredientCost = getLinesCost(ingredients, items);
  const otherCost = toAmount(otherCostText);
  const totalCost = ingredientCost + otherCost;
  const servings = toAmount(servingsText);

  return (
    <div className="bg-brand/10 border border-brand/30 rounded-lg p-4">
      {hasSizes ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2 mb-3">
            <MdCalculate className="text-brand" size={24} />
            <span className="text-content font-semibold">Estimated cost by size</span>
          </div>
          {sizes.map((part) => (
            <div key={part.size} className="flex items-center justify-between text-sm">
              <span className="text-content-muted">{part.size}</span>
              <span className="text-brand font-semibold">
                {formatVND(getLinesCost(part.ingredients, items) + toAmount(part.otherCost))}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <CostRow label="Storage items" cost={ingredientCost} />
            <CostRow label="Other cost" cost={otherCost} />
          </div>
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-brand/20">
            <div className="flex items-center gap-2">
              <MdCalculate className="text-brand" size={24} />
              <span className="text-content font-semibold">Total recipe cost</span>
            </div>
            <span className="text-brand text-2xl font-bold">{formatVND(totalCost)}</span>
          </div>
          {servings > 1 ? (
            <p className="text-content-muted text-sm mt-2 text-right">
              Cost per serving: {formatVND(totalCost / servings)}
            </p>
          ) : null}
          {sellingPrice > 0 ? (
            <p className="text-content-muted text-sm mt-2 text-right">
              Food cost: {((totalCost / sellingPrice) * 100).toFixed(1)}% of selling price
            </p>
          ) : null}
        </>
      )}
      {hint ? <p className="text-content-muted text-xs mt-2">{hint}</p> : null}
    </div>
  );
};
