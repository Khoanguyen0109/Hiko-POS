import type { ReactElement } from "react";
import { useFormContext } from "react-hook-form";
import type { FieldValues } from "react-hook-form";
import { cn } from "@/shared/lib/cn";
import { FieldFrame } from "./FieldFrame";
import type { FieldProps } from "./FieldFrame";
import type { FieldStyles } from "./fieldStyles";
import type { NativeInputProps } from "./TextField";

interface CheckboxFieldProps<Values extends FieldValues>
  extends Omit<FieldProps<Values>, "required" | "styles">,
    NativeInputProps {
  /** Classes of the checkbox. */
  className?: string;
  /** Classes of the label, which contains the checkbox. */
  labelClassName?: string;
}

// The boxed look would draw a box around the checkbox.
const CHECKBOX_STYLES: FieldStyles = { look: "outlined" };

/** One boolean. The look of the form does not apply to it. */
export const CheckboxField = <Values extends FieldValues = FieldValues>({
  name,
  label,
  hint,
  id,
  className,
  labelClassName,
  onChange,
  onBlur,
  ...inputProps
}: CheckboxFieldProps<Values>): ReactElement => {
  const { register } = useFormContext<Values>();
  return (
    <FieldFrame<Values> {...{ name, hint, id }} styles={CHECKBOX_STYLES}>
      {(controlProps) => (
        <label className={cn("flex w-fit items-center text-content-muted text-sm", labelClassName)}>
          <input
            {...inputProps}
            {...controlProps}
            type="checkbox"
            className={cn("mr-2 rounded focus:ring-brand focus:ring-2", className)}
            {...register(name, { onChange, onBlur })}
          />
          {label}
        </label>
      )}
    </FieldFrame>
  );
};
