import { useId } from "react";
import type { ReactElement, ReactNode } from "react";
import { get, useFormContext, useFormState } from "react-hook-form";
import type { FieldError, FieldPath, FieldValues } from "react-hook-form";
import { cn } from "@/shared/lib/cn";
import { ErrorIcon } from "./ErrorIcon";
import { useFieldStyles } from "./fieldStyles";
import type { FieldStyles } from "./fieldStyles";

/** Props that every field takes besides the native ones of its input. */
export interface FieldProps<Values extends FieldValues = FieldValues> {
  /** Path in the form values. Write `<TextField<FormInput> name="...">` to have it checked. */
  name: FieldPath<Values>;
  /** Text, or text with an icon. Without a label, pass `aria-label`. */
  label?: ReactNode;
  /** Help below the input; an error takes its place. */
  hint?: ReactNode;
  /** Marks the field as required. The rule itself belongs in the schema. */
  required?: boolean;
  /** Overrides the form's styles for this field. */
  styles?: FieldStyles;
}

/** Props that link an input to its label and messages. */
export interface FieldControlProps {
  id: string;
  className: string;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
  "aria-required": true | undefined;
}

interface FieldFrameProps<Values extends FieldValues> extends FieldProps<Values> {
  id?: string;
  /** Styles of this kind of field, weaker than those of the form. */
  baseStyles?: FieldStyles;
  /** Nodes before and after the input, inside the box. They bring their own classes. */
  start?: ReactNode;
  end?: ReactNode;
  children: (controlProps: FieldControlProps) => ReactNode;
}

/** Label, box, error and hint around an input. Use it directly only for inputs without a field. */
export const FieldFrame = <Values extends FieldValues = FieldValues>({
  name,
  label,
  hint,
  required = false,
  styles,
  id,
  baseStyles,
  start,
  end,
  children,
}: FieldFrameProps<Values>): ReactElement => {
  const { control } = useFormContext<Values>();
  const { errors } = useFormState({ control, name });
  const generatedId = useId();
  const classes = useFieldStyles(baseStyles, styles);

  const controlId = id ?? generatedId;
  const messageId = `${controlId}-message`;
  const error = (get(errors, name) as FieldError | undefined)?.message;

  const controlNode = children({
    id: controlId,
    className: cn(classes.control, error && classes.invalidControl),
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error || hint ? messageId : undefined,
    "aria-required": required || undefined,
  });
  const hasBox = classes.look === "boxed" || Boolean(start) || Boolean(end);

  return (
    <div className={classes.field}>
      {label ? (
        <label htmlFor={controlId} className={classes.label}>
          {label}
          {required ? (
            <span aria-hidden="true" className={classes.requiredMark}>
              {" *"}
            </span>
          ) : null}
        </label>
      ) : null}

      {hasBox ? (
        <div className={cn(classes.box, error && classes.invalidBox)}>
          {start}
          {controlNode}
          {end}
        </div>
      ) : (
        controlNode
      )}

      {error ? (
        <p id={messageId} className={classes.error}>
          <ErrorIcon icon={classes.errorIcon} />
          {error}
        </p>
      ) : null}
      {hint && !error ? (
        <p id={messageId} className={classes.hint}>
          {hint}
        </p>
      ) : null}
    </div>
  );
};
