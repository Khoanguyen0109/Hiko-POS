import type { ReactElement } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { CheckboxField, NumberField } from "@/shared/ui/form";
import type { ToppingFormInput, ToppingStoreChoice } from "./toppingSchema";

interface ToppingStoreFieldsProps {
  title: string;
  choices: readonly ToppingStoreChoice[];
  isLoading: boolean;
  isFailed: boolean;
}

/** Where the topping is sold, and for which price if that differs from the catalog. */
export const ToppingStoreFields = ({ title, choices, isLoading, isFailed }: ToppingStoreFieldsProps): ReactElement => {
  const { control } = useFormContext<ToppingFormInput>();
  const price = useWatch({ control, name: "price" });
  const placeholder = price && !Number.isNaN(Number(price)) ? price : "Inherit";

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
      <div className="space-y-2">
        {choices.map(({ storeId, name, code }) => (
          <div key={storeId} role="group" aria-label={name} className="rounded-lg bg-surface-input p-3 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-content">{name}</p>
                {code ? <p className="text-xs text-content-muted">{code}</p> : null}
              </div>
              <div className="shrink-0">
                <CheckboxField<ToppingFormInput>
                  name={`stores.${storeId}.isEnabled`}
                  label="Sell here"
                  labelClassName="gap-2 text-xs"
                  className="mr-0"
                />
              </div>
            </div>
            <NumberField<ToppingFormInput>
              name={`stores.${storeId}.price`}
              aria-label={`Price at ${name}`}
              placeholder={placeholder}
              min="0"
              step="0.01"
              styles={{ control: "bg-surface-raised" }}
            />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-line p-3">
      <p className="text-sm font-medium text-content">{title}</p>
      <p className="text-xs text-content-muted">
        Empty price uses the catalog price. Uncheck a store to hide the topping there.
      </p>
      {content}
    </div>
  );
};
