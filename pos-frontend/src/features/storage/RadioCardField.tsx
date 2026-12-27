import type { ReactElement, ReactNode } from "react";
import { useController, useFormContext } from "react-hook-form";
import type { FieldPath, FieldValues } from "react-hook-form";
import type { Option } from "@/shared/lib/options";
import { FieldFrame } from "@/shared/ui/form";
import type { FieldStyles } from "@/shared/ui/form";

// The cards have their own borders.
const RADIO_STYLES: FieldStyles = { look: "outlined" };

interface RadioCardFieldProps<Values extends FieldValues> {
  name: FieldPath<Values>;
  label: ReactNode;
  /** Name of the group for screen readers. */
  groupLabel: string;
  required?: boolean;
  hint?: ReactNode;
  options: readonly Option<string>[];
  /** Shown while there are no options. */
  emptyText?: string;
  /** Called after the form has the new value. */
  onSelect?: (value: string) => void;
}

/** One choice out of a list, as a column of cards. */
export const RadioCardField = <Values extends FieldValues>({
  name,
  label,
  groupLabel,
  required,
  hint,
  options,
  emptyText,
  onSelect,
}: RadioCardFieldProps<Values>): ReactElement => {
  const { control } = useFormContext<Values>();
  const { field } = useController({ control, name });
  return (
    <FieldFrame<Values> {...{ name, label, hint, required }} styles={RADIO_STYLES}>
      {(controlProps) => (
        <div {...controlProps} className="space-y-2" role="radiogroup" aria-label={groupLabel}>
          {options.length === 0 && emptyText ? (
            <p className="text-sm text-content-muted">{emptyText}</p>
          ) : null}
          {options.map(({ value, label: text }, index) => {
            const isSelected = field.value === value;
            return (
              <label
                key={value}
                className={`flex items-center gap-3 rounded-lg px-4 py-3 border cursor-pointer ${
                  isSelected ? "border-brand bg-surface-input" : "border-line bg-surface-raised"
                }`}
              >
                <input
                  // The first one gets the focus when the choice is missing.
                  ref={index === 0 ? field.ref : undefined}
                  type="radio"
                  name={field.name}
                  value={value}
                  checked={isSelected}
                  onChange={() => {
                    field.onChange(value);
                    onSelect?.(value);
                  }}
                  onBlur={field.onBlur}
                  className="h-4 w-4 accent-[var(--color-primary)]"
                />
                <span className="text-sm text-white">{text}</span>
              </label>
            );
          })}
        </div>
      )}
    </FieldFrame>
  );
};
