import type { ReactElement } from "react";
import type { FieldValues } from "react-hook-form";
import { CheckedInput } from "./CheckedInput";
import type { InputFieldProps } from "./TextField";

/**
 * A calendar day. The form value is `YYYY-MM-DD`, or "" when empty. Check it with `requiredDate` or
 * `optionalDate`: they refuse a date that is only partly filled.
 */
export const DateField = <Values extends FieldValues = FieldValues>(
  props: InputFieldProps<Values>
): ReactElement => <CheckedInput<Values> {...props} type="date" />;
