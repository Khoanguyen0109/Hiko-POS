import { useRef } from "react";
import type { ReactElement } from "react";
import { useFormContext } from "react-hook-form";
import type { FieldValues } from "react-hook-form";
import { FieldFrame } from "./FieldFrame";
import { NOT_A_NUMBER } from "./formValues";
import type { InputFieldProps } from "./TextField";

/**
 * A number, kept as the string that was typed; parse it with `requiredNumber` or `optionalNumber`.
 * Phones show a decimal keypad. Pass `inputMode="numeric"` for whole numbers, and
 * `inputMode="text"` where a minus sign is allowed, because the keypads have none.
 */
export const NumberField = <Values extends FieldValues = FieldValues>({
  name,
  label,
  hint,
  required,
  styles,
  start,
  end,
  id,
  inputMode = "decimal",
  onChange,
  onBlur,
  ...inputProps
}: InputFieldProps<Values>): ReactElement => {
  const { register } = useFormContext<Values>();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { ref, ...registration } = register(name, {
    onChange,
    onBlur,
    // Browsers report "" for text such as "1e", which must not pass for an empty field.
    setValueAs: (value: unknown) =>
      value === "" && inputRef.current?.validity.badInput ? NOT_A_NUMBER : value,
  });

  return (
    <FieldFrame<Values> {...{ name, label, hint, required, styles, start, end, id }}>
      {(controlProps) => (
        <input
          {...inputProps}
          {...controlProps}
          type="number"
          inputMode={inputMode}
          {...registration}
          ref={(element) => {
            inputRef.current = element;
            ref(element);
          }}
        />
      )}
    </FieldFrame>
  );
};
