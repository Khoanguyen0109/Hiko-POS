import { useEffect, useId, useRef, useState } from "react";
import type { ComponentProps, FormEvent, ReactElement, ReactNode } from "react";
import { FormProvider, useFormState } from "react-hook-form";
import type { FieldValues, UseFormReturn } from "react-hook-form";
import { MdCancel, MdSave } from "react-icons/md";
import { cn } from "@/shared/lib/cn";
import { BottomSheet } from "../BottomSheet";
import { FieldStylesContext } from "./fieldStyles";
import type { FieldStyles } from "./fieldStyles";

/** What a custom footer needs to submit the form. */
interface FormFooterState {
  /** Spread these on the submit button. */
  submitProps: { type: "submit"; form: string; disabled: boolean };
  /** True while saving. */
  isBusy: boolean;
}

/**
 * The sheet as it was when the form was submitted. Once the user has closed it, both functions do
 * nothing, so a slow save cannot touch the record that is opened next.
 */
export interface SubmittedSheet {
  close: () => void;
  /** Shows an error above the fields until the next submit. */
  showError: (message: string) => void;
}

interface FormSheetProps<Input extends FieldValues, Output> {
  form: UseFormReturn<Input, unknown, Output>;
  /** Gets the parsed values. Return the promise of the request, and handle its errors. */
  onSubmit: (values: Output, sheet: SubmittedSheet) => Promise<void> | void;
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
  /** Replaces the Cancel and Save buttons. */
  footer?: (state: FormFooterState) => ReactNode;
  /** Keeps the footer below the scrolling body, in the bordered footer of `BottomSheet`. */
  isFooterPinned?: boolean;
  /** Classes of the element around the children, which has `space-y-6` by default. */
  className?: string;
  bodyClassName?: string;
  errorClassName?: string;
  submitClassName?: string;
  children?: ReactNode;
}

const NO_STYLES: FieldStyles = {};

/** A form in a `BottomSheet`. Opening it resets the form to its `values` or `defaultValues`. */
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
  isFooterPinned = false,
  className,
  bodyClassName = "p-4 sm:p-6",
  errorClassName,
  submitClassName,
  children,
}: FormSheetProps<Input, Output>): ReactElement => {
  const { control, handleSubmit, reset, setError } = form;
  const formState = useFormState({ control });
  const formId = useId();
  const isSavingRef = useRef(false);
  // Counts how often the sheet was closed, to recognise a save from an earlier opening.
  const closeCountRef = useRef(0);
  // Not the state of React Hook Form, which a reset clears while the request is still running.
  const [isSaving, setIsSaving] = useState(false);
  const isBusy = isSubmitting || isSaving;

  useEffect(() => {
    // `resetOptions` of the form are for new `values` while it is open, so they must not apply here.
    if (isOpen) reset(undefined, { keepDirtyValues: false });
    return () => {
      closeCountRef.current += 1;
    };
  }, [isOpen, reset]);

  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    // React also passes the event to a form around this sheet.
    event.stopPropagation();
    // The second click of a double click comes before the button is disabled.
    if (isSavingRef.current || isBusy || isSubmitDisabled || readOnly) return;
    isSavingRef.current = true;
    setIsSaving(true);
    const closeCount = closeCountRef.current;
    const ifStillOpen = (action: () => void): void => {
      if (closeCountRef.current === closeCount) action();
    };
    const sheet: SubmittedSheet = {
      close: () => ifStillOpen(onClose),
      showError: (message) => ifStillOpen(() => setError("root", { message })),
    };
    try {
      await handleSubmit((values) => onSubmit(values, sheet))(event);
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  const submitProps: FormFooterState["submitProps"] = {
    type: "submit",
    form: formId,
    disabled: isBusy || isSubmitDisabled,
  };
  const defaultFooter = (
    <div
      className={cn(
        "flex items-center justify-end gap-4",
        !isFooterPinned && "pt-6 border-t border-line"
      )}
    >
      <button
        type="button"
        onClick={onClose}
        className="px-6 py-2 bg-surface text-content rounded-lg hover:bg-line transition-colors flex items-center gap-2"
      >
        <MdCancel /> Cancel
      </button>
      <button
        {...submitProps}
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

  const editFooter = footer ? footer({ submitProps, isBusy }) : defaultFooter;
  const footerNode = readOnly ? null : editFooter;

  return (
    <FormProvider {...form}>
      <FieldStylesContext.Provider value={fieldStyles}>
        <BottomSheet
          isOpen={isOpen}
          onClose={onClose}
          title={title}
          size={size}
          bodyClassName={bodyClassName}
          footer={isFooterPinned ? footerNode : null}
        >
          {formState.errors.root?.message ? (
            <div role="alert" className={cn("mb-4 rounded-lg bg-red-500 p-4 text-white", errorClassName)}>
              {formState.errors.root.message}
            </div>
          ) : null}

          {/* The schema validates, so the browser must not. The fieldset does the layout. */}
          <form id={formId} onSubmit={submit} noValidate className="contents">
            <fieldset disabled={readOnly} className={cn("min-w-0 space-y-6", className)}>
              {children}
              {isFooterPinned ? null : footerNode}
            </fieldset>
          </form>
        </BottomSheet>
      </FieldStylesContext.Provider>
    </FormProvider>
  );
};
