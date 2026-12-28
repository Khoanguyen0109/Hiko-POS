import type { ReactElement } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { formatVND } from "@/shared/lib/money";
import { NumberField } from "@/shared/ui/form";
import type { StorageItem } from "@/types/storage";
import { getLinesCost, toAmount } from "./recipeCosts";
import { RecipeLines } from "./RecipeLines";
import type { RecipeFormInput } from "./recipeSchema";

interface RecipeSizeProps {
  index: number;
  items: readonly StorageItem[];
}

const RecipeSize = ({ index, items }: RecipeSizeProps): ReactElement => {
  const { control } = useFormContext<RecipeFormInput>();
  const { size, ingredients, otherCost, isCopied } = useWatch({ control, name: `sizes.${index}` });
  return (
    <div className="bg-surface-input rounded-lg p-4 border border-line">
      <h3 className="text-content font-semibold text-lg mb-4">{size} Size</h3>
      {isCopied ? (
        <p className="text-content-muted text-sm mb-3">
          This size had no recipe. Its storage items and other cost were copied from the base recipe, and are saved
          with this recipe.
        </p>
      ) : null}
      <RecipeLines path={`sizes.${index}.ingredients`} size={size} items={items} />
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <NumberField<RecipeFormInput>
          name={`sizes.${index}.otherCost`}
          label="Other cost (cup, labor, etc.)"
          min="0"
          step="1000"
          placeholder="0"
        />
        <div className="flex flex-col justify-end text-right">
          <p className="text-content-muted text-xs">Total for {size}</p>
          <p className="text-brand font-semibold">
            {formatVND(getLinesCost(ingredients, items) + toAmount(otherCost))}
          </p>
        </div>
      </div>
    </div>
  );
};

/** The storage items of each size. */
export const RecipeSizes = ({ items }: { items: readonly StorageItem[] }): ReactElement => {
  const { control } = useFormContext<RecipeFormInput>();
  const sizes = useWatch({ control, name: "sizes" });
  return (
    <>
      <div className="bg-surface-input border border-line rounded-lg p-4">
        <p className="text-content text-sm">
          This dish has size variants. Define storage items for each size separately.
        </p>
      </div>
      {sizes.map(({ size }, index) => (
        <RecipeSize key={size} index={index} items={items} />
      ))}
    </>
  );
};
