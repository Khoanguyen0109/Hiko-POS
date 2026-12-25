import type { ReactElement } from "react";
import type { FieldValues } from "react-hook-form";
import { CheckedInput } from "./CheckedInput";
import type { InputFieldProps } from "./TextField";

/** A time of day. The form value is `HH:mm`, or "" when empty. Check it with `requiredTime` or `optionalTime`. */
export const TimeField = <Values extends FieldValues = FieldValues>(
  props: InputFieldProps<Values>
): ReactElement => <CheckedInput<Values> {...props} type="time" />;
