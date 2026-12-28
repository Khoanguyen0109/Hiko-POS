import type { ComponentPropsWithoutRef, ReactElement } from "react";
import { useController, useFormContext } from "react-hook-form";
import type { FieldValues } from "react-hook-form";
import type { Option } from "@/shared/lib/options";
import { FieldFrame } from "./FieldFrame";
import type { FieldProps } from "./FieldFrame";
import type { FieldStyles } from "./fieldStyles";

interface SelectFieldProps<Values extends FieldValues>
  extends FieldProps<Values>,
    Omit<
      ComponentPropsWithoutRef<"select">,
      "name" | "value" | "defaultValue" | "required" | "className" | "children" | "multiple"
    > {
  options: readonly Option<string>[];
  /** Adds a first option with the value "". It can only be chosen when the field is optional. */
  placeholder?: string;
}

const SELECT_STYLES: FieldStyles = { box: "block", control: "w-full" };

export const SelectField = <Values extends FieldValues = FieldValues>({
  name,
  label,
  hint,
  required,
  styles,
  id,
  options,
  placeholder,
  onChange,
  onBlur,
  ...selectProps
}: SelectFieldProps<Values>): ReactElement => {
  const { control } = useFormContext<Values>();
  // Controlled, unlike the other fields: the value must also show when its option loads later.
  const { field } = useController({ control, name });
  // Without a matching option, React selects the first enabled one, which would look like a choice.
  const isInList = options.some((option) => option.value === field.value);
  const shownValue = placeholder === undefined || isInList ? field.value : "";

  return (
    <FieldFrame<Values> {...{ name, label, hint, required, styles, id }} baseStyles={SELECT_STYLES}>
      {(controlProps) => (
        <select
          {...selectProps}
          {...controlProps}
          name={field.name}
          ref={field.ref}
          value={shownValue}
          onChange={(event) => {
            field.onChange(event);
            onChange?.(event);
          }}
          onBlur={(event) => {
            field.onBlur();
            onBlur?.(event);
          }}
        >
          {/* The list of a transparent select needs its own background. */}
          {placeholder === undefined ? null : (
            <option value="" disabled={required} className="bg-surface-raised">
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value} className="bg-surface-raised">
              {option.label}
            </option>
          ))}
        </select>
      )}
    </FieldFrame>
  );
};
