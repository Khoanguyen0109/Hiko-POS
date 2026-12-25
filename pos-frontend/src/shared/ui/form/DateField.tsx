import type { ReactElement } from "react";
import { useFormContext } from "react-hook-form";
import type { FieldValues } from "react-hook-form";
import { FieldFrame } from "./FieldFrame";
import type { InputFieldProps } from "./TextField";

/** A calendar day. The form value is `YYYY-MM-DD`, or "" when empty. */
export const DateField = <Values extends FieldValues = FieldValues>({
  name,
  label,
  hint,
  required,
  styles,
  start,
  end,
  id,
  onChange,
  onBlur,
  ...inputProps
}: InputFieldProps<Values>): ReactElement => {
  const { register } = useFormContext<Values>();
  return (
    <FieldFrame<Values> {...{ name, label, hint, required, styles, start, end, id }}>
      {(controlProps) => (
        <input {...inputProps} {...controlProps} type="date" {...register(name, { onChange, onBlur })} />
      )}
    </FieldFrame>
  );
};
