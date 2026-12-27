import type { ReactElement } from "react";
import { useController, useFormContext } from "react-hook-form";
import { FieldFrame } from "@/shared/ui/form";
import type { FieldStyles } from "@/shared/ui/form";
import { isChosen } from "./storageItemSchema";
import type { StorageItemFormInput, StoreRow } from "./storageItemSchema";

const STORES_STYLES: FieldStyles = { look: "outlined" };

interface StoreChoicesFieldProps {
  rows: readonly StoreRow[];
  isLoading: boolean;
  title: string;
}

/** In which stores the item is active. */
export const StoreChoicesField = ({ rows, isLoading, title }: StoreChoicesFieldProps): ReactElement => {
  const { control } = useFormContext<StorageItemFormInput>();
  const { field } = useController({ control, name: "storeChoices" });

  let content: ReactElement;
  if (isLoading) {
    content = <p className="text-xs text-content-muted">Loading stores...</p>;
  } else if (rows.length === 0) {
    content = <p className="text-xs text-content-muted">No active stores.</p>;
  } else {
    content = (
      <FieldFrame<StorageItemFormInput> name="storeChoices" styles={STORES_STYLES}>
        {(controlProps) => (
          <div
            {...controlProps}
            role="group"
            aria-label={title}
            className="max-h-52 space-y-2 overflow-y-auto pr-1"
          >
            {rows.map((row, index) => (
              <div
                key={row.storeId}
                className="flex items-center justify-between gap-3 rounded-lg bg-surface-raised p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-content">{row.name}</p>
                  {row.code ? <p className="text-xs text-content-muted">{row.code}</p> : null}
                </div>
                <label className="flex shrink-0 items-center gap-2 text-xs text-content-muted">
                  <input
                    // The first one gets the focus when no store is chosen.
                    ref={index === 0 ? field.ref : undefined}
                    type="checkbox"
                    checked={isChosen(row, field.value)}
                    onChange={(event) => field.onChange({ ...field.value, [row.storeId]: event.target.checked })}
                    onBlur={field.onBlur}
                    className="h-4 w-4 rounded border-line bg-surface-input text-brand focus:ring-brand"
                  />
                  Active here
                </label>
              </div>
            ))}
          </div>
        )}
      </FieldFrame>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-line p-4">
      <p className="text-sm font-medium text-content">{title}</p>
      <p className="text-xs text-content-muted">
        Uncheck a store to hide this item there. Checking a store that does not have it yet adds a copy with stock 0.
      </p>
      {content}
    </div>
  );
};
