import type { ReactElement } from "react";
import { get, useFormContext, useFormState } from "react-hook-form";
import type { FieldError, FieldPath, FieldValues } from "react-hook-form";
import { ErrorIcon } from "./ErrorIcon";
import { useFieldStyles } from "./fieldStyles";

interface FormErrorProps<Values extends FieldValues> {
  /** Path of a value that has no field of its own, such as a list. */
  name: FieldPath<Values>;
  className?: string;
}

/** The error of a value without a field, such as "Add at least one item". */
export const FormError = <Values extends FieldValues = FieldValues>({
  name,
  className,
}: FormErrorProps<Values>): ReactElement | null => {
  const { control } = useFormContext<Values>();
  const { errors } = useFormState({ control, name });
  const classes = useFieldStyles(undefined, { error: className });

  // React Hook Form keeps the error of a field array under `root`, next to those of its items.
  const error = get(errors, name) as (FieldError & { root?: FieldError }) | undefined;
  const message = error?.root?.message ?? error?.message;
  // An item can have a field called "message", whose error is an object.
  if (typeof message !== "string" || message === "") return null;

  return (
    <p role="alert" className={classes.error}>
      <ErrorIcon icon={classes.errorIcon} />
      {message}
    </p>
  );
};
