import type { ReactElement } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { CheckboxField, NumberField } from "@/shared/ui/form";
import { SMALL_FIELD_STYLES } from "./dishFieldStyles";
import type { DishFormInput, DishStoreChoice } from "./dishSchema";

/** A price as typed, or "" while it is no number. */
const toShownPrice = (price: string): string => (Number.isNaN(Number(price)) ? "" : price);

const StorePriceFields = ({ storeId }: { storeId: string }): ReactElement => {
  const { control } = useFormContext<DishFormInput>();
  const [hasSizeVariants, price, sizeVariants] = useWatch({
    control,
    name: ["hasSizeVariants", "price", "sizeVariants"],
  });

  if (!hasSizeVariants) {
    return (
      <NumberField<DishFormInput>
        name={`stores.${storeId}.price`}
        label="Store price (₫)"
        placeholder={toShownPrice(price) || "Inherit"}
        min="0"
        step="0.01"
        styles={SMALL_FIELD_STYLES}
      />
    );
  }

  // A size that is chosen twice, which the form refuses, must not show the same input twice.
  const sizes = sizeVariants.filter(({ size }, index) => sizeVariants.findIndex((other) => other.size === size) === index);
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {sizes.map((variant) => {
        const defaultPrice = toShownPrice(variant.price);
        return (
          <NumberField<DishFormInput>
            key={variant.size}
            name={`stores.${storeId}.sizePrices.${variant.size}`}
            label={`${variant.size} default ${defaultPrice || "—"}`}
            placeholder={defaultPrice || "Inherit"}
            min="0"
            step="0.01"
            styles={SMALL_FIELD_STYLES}
          />
        );
      })}
    </div>
  );
};

interface DishStoreFieldsProps {
  title: string;
  choices: readonly DishStoreChoice[];
  isLoading: boolean;
  isFailed: boolean;
}

/** Where the dish is sold, and for which price if that differs from the catalog. */
export const DishStoreFields = ({ title, choices, isLoading, isFailed }: DishStoreFieldsProps): ReactElement => {
  let content: ReactElement;
  if (isLoading) {
    content = <p className="text-xs text-content-muted">Loading stores...</p>;
  } else if (isFailed) {
    content = (
      <p role="alert" className="text-xs text-red-400">
        Could not load the store settings. Saving leaves them as they are.
      </p>
    );
  } else if (choices.length === 0) {
    content = <p className="text-xs text-content-muted">No active stores.</p>;
  } else {
    content = (
      <div className="space-y-3">
        {choices.map(({ storeId, name, code }) => (
          <div key={storeId} role="group" aria-label={name} className="rounded-lg bg-surface-raised p-3 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-content">{name}</p>
                {code ? <p className="text-xs text-content-muted">{code}</p> : null}
              </div>
              <div className="shrink-0">
                <CheckboxField<DishFormInput>
                  name={`stores.${storeId}.isEnabled`}
                  label="Sell here"
                  labelClassName="gap-2 text-xs"
                  className="mr-0 w-4 h-4 text-yellow-400 bg-surface-input border-gray-600 focus:ring-yellow-400"
                />
              </div>
            </div>
            <StorePriceFields storeId={storeId} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-line p-4">
      <p className="text-sm font-medium text-content">{title}</p>
      <p className="text-xs text-content-muted">
        Empty price uses the default catalog price. Store price is used first if set.
      </p>
      {content}
    </div>
  );
};
