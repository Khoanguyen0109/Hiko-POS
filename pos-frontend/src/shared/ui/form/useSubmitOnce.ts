import { useRef, useState } from "react";
import type { FormEvent } from "react";
import type { FieldValues, UseFormReturn } from "react-hook-form";

interface SubmitOnce {
  /** For the `onSubmit` of the form element. */
  handleSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  /** True until the promise of `onSubmit` has settled. */
  isSaving: boolean;
}

/** For a form outside a `FormSheet`: while it saves, another submit does nothing. */
export const useSubmitOnce = <Input extends FieldValues, Output>(
  form: UseFormReturn<Input, unknown, Output>,
  onSubmit: (values: Output) => Promise<void>
): SubmitOnce => {
  const [isSaving, setIsSaving] = useState(false);
  // The second tap of a double tap comes before the button is disabled.
  const isSavingRef = useRef(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);
    try {
      await form.handleSubmit(onSubmit)(event);
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  return { handleSubmit, isSaving };
};
