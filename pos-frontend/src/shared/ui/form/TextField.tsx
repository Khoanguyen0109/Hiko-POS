import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from "react";
import { useFormContext } from "react-hook-form";
import type { FieldValues } from "react-hook-form";
import { FieldFrame } from "./FieldFrame";
import type { FieldProps } from "./FieldFrame";

/** Native props of an input, without those that the form controls. */
export type NativeInputProps = Omit<
  ComponentPropsWithoutRef<"input">,
  "name" | "type" | "value" | "defaultValue" | "checked" | "defaultChecked" | "required" | "className"
>;

export interface InputFieldProps<Values extends FieldValues> extends FieldProps<Values>, NativeInputProps {
  /** Nodes before and after the input, such as an icon or a unit. They bring their own classes. */
  start?: ReactNode;
  end?: ReactNode;
}

interface TextFieldProps<Values extends FieldValues> extends InputFieldProps<Values> {
  type?: "text" | "email" | "tel" | "url" | "password" | "search" | "time";
}

export const TextField = <Values extends FieldValues = FieldValues>({
  name,
  label,
  hint,
  required,
  styles,
  start,
  end,
  id,
  type = "text",
  onChange,
  onBlur,
  ...inputProps
}: TextFieldProps<Values>): ReactElement => {
  const { register } = useFormContext<Values>();
  return (
    <FieldFrame<Values> {...{ name, label, hint, required, styles, start, end, id }}>
      {(controlProps) => (
        <input {...inputProps} {...controlProps} type={type} {...register(name, { onChange, onBlur })} />
      )}
    </FieldFrame>
  );
};
