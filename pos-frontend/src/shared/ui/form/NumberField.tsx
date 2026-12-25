import type { ReactElement } from "react";
import type { FieldValues } from "react-hook-form";
import { CheckedInput } from "./CheckedInput";
import type { InputFieldProps } from "./TextField";

/**
 * A number, kept as the string that was typed; parse it with `requiredNumber` or `optionalNumber`.
 * Phones show a decimal keypad. Pass `inputMode="numeric"` for whole numbers, and
 * `inputMode="text"` where a minus sign is allowed, because the keypads have none.
 */
export const NumberField = <Values extends FieldValues = FieldValues>({
  inputMode = "decimal",
  ...props
}: InputFieldProps<Values>): ReactElement => (
  <CheckedInput<Values> {...props} type="number" inputMode={inputMode} />
);
