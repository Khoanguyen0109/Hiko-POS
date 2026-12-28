import type { ComponentPropsWithoutRef, ReactElement } from "react";
import { useFormContext } from "react-hook-form";
import type { FieldValues } from "react-hook-form";
import { FieldFrame } from "./FieldFrame";
import type { FieldProps } from "./FieldFrame";
import type { FieldStyles } from "./fieldStyles";

interface TextareaFieldProps<Values extends FieldValues>
  extends FieldProps<Values>,
    Omit<ComponentPropsWithoutRef<"textarea">, "name" | "value" | "defaultValue" | "required" | "className"> {}

const TEXTAREA_STYLES: FieldStyles = { box: "block", control: "w-full resize-none" };

export const TextareaField = <Values extends FieldValues = FieldValues>({
  name,
  label,
  hint,
  required,
  styles,
  id,
  rows = 3,
  onChange,
  onBlur,
  ...textareaProps
}: TextareaFieldProps<Values>): ReactElement => {
  const { register } = useFormContext<Values>();
  return (
    <FieldFrame<Values> {...{ name, label, hint, required, styles, id }} baseStyles={TEXTAREA_STYLES}>
      {(controlProps) => (
        <textarea
          {...textareaProps}
          {...controlProps}
          rows={rows}
          {...register(name, { onChange, onBlur })}
        />
      )}
    </FieldFrame>
  );
};
