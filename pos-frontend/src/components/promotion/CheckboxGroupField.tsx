import { useId } from "react";
import type { ReactElement } from "react";
import { useController, useFormContext } from "react-hook-form";
import { cn } from "@/shared/lib/cn";
import type { Option } from "@/shared/lib/options";
import { FormError } from "@/shared/ui/form";
import type { PromotionFormInput } from "./promotionSchema";

/** Classes of the group, of each choice, of its checkbox and of its text. */
const LAYOUTS = {
  list: {
    group: "max-h-48 overflow-y-auto bg-surface-input border border-line rounded-md p-3",
    option: "py-1",
    checkbox: "border-gray-300",
    text: "",
  },
  grid: {
    group: "grid grid-cols-2 md:grid-cols-3 gap-2",
    option: "",
    checkbox: "border-gray-300",
    text: "",
  },
  tiles: {
    group: "grid grid-cols-2 sm:grid-cols-3 gap-2",
    option: "p-2 bg-surface-input border border-line rounded-md hover:bg-surface-hover cursor-pointer",
    checkbox: "border-line bg-surface-input text-brand focus:ring-brand focus:ring-2",
    text: "",
  },
  days: {
    group: "grid grid-cols-7 gap-2",
    option: "p-2 bg-surface-input border border-line rounded-md hover:bg-surface-hover cursor-pointer",
    checkbox: "border-line bg-surface-input text-brand focus:ring-brand focus:ring-2",
    text: "capitalize",
  },
};

interface CheckboxGroupFieldProps {
  name: "specificDishes" | "categories" | "freeToppings" | "applicableSizes" | "daysOfWeek";
  label: string;
  hint?: string;
  options: readonly Option<string>[];
  layout: keyof typeof LAYOUTS;
  /** Shown in place of the choices while there are none. */
  emptyText?: string;
}

/** Several choices out of a list. The value holds them in the order in which they were chosen. */
export const CheckboxGroupField = ({
  name,
  label,
  hint,
  options,
  layout,
  emptyText,
}: CheckboxGroupFieldProps): ReactElement => {
  const { control } = useFormContext<PromotionFormInput>();
  const { field } = useController({ control, name });
  const labelId = useId();
  const classes = LAYOUTS[layout];
  const selected: readonly string[] = field.value;

  return (
    <div>
      <p id={labelId} className="block text-sm font-medium text-content mb-2">
        {label}
      </p>
      {hint ? <p className="text-xs text-content-muted mb-2">{hint}</p> : null}
      <div role="group" aria-labelledby={labelId} className={classes.group}>
        {options.length === 0 && emptyText ? (
          <div className="col-span-full text-content-muted text-sm py-4 text-center">{emptyText}</div>
        ) : null}
        {options.map(({ value, label: text }, index) => (
          <label key={value} className={cn("flex items-center space-x-2", classes.option)}>
            <input
              // The first one gets the focus when the choice is missing.
              ref={index === 0 ? field.ref : undefined}
              type="checkbox"
              checked={selected.includes(value)}
              onChange={(event) =>
                field.onChange(
                  event.target.checked ? [...selected, value] : selected.filter((other) => other !== value)
                )
              }
              onBlur={field.onBlur}
              className={cn("rounded", classes.checkbox)}
            />
            <span className={cn("text-sm text-content", classes.text)}>{text}</span>
          </label>
        ))}
      </div>
      <FormError<PromotionFormInput> name={name} className="text-red-500" />
    </div>
  );
};
