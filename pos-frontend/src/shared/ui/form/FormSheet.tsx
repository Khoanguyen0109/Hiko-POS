import { useEffect, useRef } from "react";
import type { ComponentProps, FormEvent, ReactElement, ReactNode } from "react";
import { FormProvider, useFormState } from "react-hook-form";
import type { FieldValues, UseFormReturn } from "react-hook-form";
import { MdCancel, MdSave } from "react-icons/md";
import { cn } from "@/shared/lib/cn";
import { BottomSheet } from "../BottomSheet";
import { FieldStylesContext } from "./fieldStyles";
import type { FieldStyles } from "./fieldStyles";

interface FormSheetProps<Input extends FieldValues, Output> {
  form: UseFormReturn<Input, unknown, Output>;
  /** Gets the parsed values. Return the promise of the request, and handle its errors. */
  onSubmit: (values: Output) => Promise<void> | void;
  isOpen: boolean;
  onClose: () => void;
  title: ReactNode;
  submitText?: string;
  /** Only needed for work that continues after the promise of `onSubmit` has settled. */
  isSubmitting?: boolean;
  /** Blocks saving for a reason that is no field error, such as data that is still loading. */
  isSubmitDisabled?: boolean;
  /** Disables every input and hides the footer, for forms with a view mode. */
  readOnly?: boolean;
  size?: ComponentProps<typeof BottomSheet>["size"];
  /** Styles of every field in the form. Keep the object outside the component. */
  fieldStyles?: FieldStyles;
  /** Replaces the footer. It is inside the form, so it needs a button with `type="submit"`. */
  footer?: ReactNode;
  /** Classes that space the children, `space-y-6` by default. */
  className?: string;
  bodyClassName?: string;
  errorClassName?: string;
  submitClassName?: string;
  children?: ReactNode;
}

const NO_STYLES: FieldStyles = {};

/**
 * A form in a `BottomSheet`. Opening it resets the form to its `values` or `defaultValues`.
 * An error set with `form.setError("root", { message })` shows above the fields until the
 * next submit.
 */
export const FormSheet = <Input extends FieldValues, Output>({
  form,
  onSubmit,
  isOpen,
  onClose,
  title,
  submitText = "Save",
  isSubmitting = false,
  isSubmitDisabled = false,
  readOnly = false,
  size,
  fieldStyles = NO_STYLES,
  footer,
  className,
  bodyClassName = "p-4 sm:p-6",
  errorClassName,
  submitClassName,
  children,
}: FormSheetProps<Input, Output>): ReactElement => {
  const { control, handleSubmit, reset } = form;
  const formState = useFormState({ control });
  const isSubmittingRef = useRef(false);
  const isBusy = isSubmitting || formState.isSubmitting;
  const layout = cn("space-y-6", className);

  useEffect(() => {
    if (isOpen) reset();
  }, [isOpen, reset]);

  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    // The second click of a double click comes before the button is disabled.
    if (isSubmittingRef.current || isBusy || isSubmitDisabled || readOnly) return;
    isSubmittingRef.current = true;
    try {
      await handleSubmit(onSubmit)(event);
    } finally {
      isSubmittingRef.current = false;
    }
  };

  const defaultFooter = (
    <div className="flex items-center justify-end gap-4 pt-6 border-t border-line">
      <button
        type="button"
        onClick={onClose}
        className="px-6 py-2 bg-surface text-content rounded-lg hover:bg-line transition-colors flex items-center gap-2"
      >
        <MdCancel /> Cancel
      </button>
      <button
        type="submit"
        disabled={isBusy || isSubmitDisabled}
        className={cn(
          "px-6 py-2 bg-brand text-content rounded-lg hover:bg-brand-hover transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed",
          submitClassName
        )}
      >
        <MdSave />
        {isBusy ? "Saving..." : submitText}
      </button>
    </div>
  );

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={title} size={size} bodyClassName={bodyClassName}>
      {formState.errors.root?.message ? (
        <div role="alert" className={cn("mb-4 rounded-lg bg-red-500 p-4 text-white", errorClassName)}>
          {formState.errors.root.message}
        </div>
      ) : null}

      <FormProvider {...form}>
        <FieldStylesContext.Provider value={fieldStyles}>
          {/* The schema validates, so the browser must not. */}
          <form onSubmit={submit} noValidate className={layout}>
            <fieldset disabled={readOnly} className={cn("min-w-0", layout)}>
              {children}
            </fieldset>
            {readOnly ? null : (footer ?? defaultFooter)}
          </form>
        </FieldStylesContext.Provider>
      </FormProvider>
    </BottomSheet>
  );
};
