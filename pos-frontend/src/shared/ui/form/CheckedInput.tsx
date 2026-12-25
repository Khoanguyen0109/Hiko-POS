import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import { useFormContext } from "react-hook-form";
import type { ChangeHandler, FieldValues } from "react-hook-form";
import { FieldFrame } from "./FieldFrame";
import { INVALID_INPUT } from "./formValues";
import type { InputFieldProps } from "./TextField";

interface CheckedInputProps<Values extends FieldValues> extends InputFieldProps<Values> {
  type: "date" | "time" | "number";
}

/**
 * An input whose text can be incomplete or invalid, such as a date without a year. The browser then
 * reports the value "", as for an empty input, so the form value becomes `INVALID_INPUT` instead.
 * That value is never written to the input, which would erase what the user typed.
 */
export const CheckedInput = <Values extends FieldValues = FieldValues>({
  name,
  label,
  hint,
  required,
  styles,
  start,
  end,
  id,
  type,
  onChange,
  onBlur,
  ...inputProps
}: CheckedInputProps<Values>): ReactElement => {
  const { register, getValues } = useFormContext<Values>();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isReadingRef = useRef(false);

  const isInvalid = (): boolean => inputRef.current?.value === "" && inputRef.current.validity.badInput;

  const { ref, ...registration } = register(name, {
    onChange,
    onBlur,
    // Also called for a value that is about to replace the text, which must stay as it is.
    setValueAs: (value: unknown) => (isReadingRef.current && isInvalid() ? INVALID_INPUT : value),
  });

  /** Runs a handler of React Hook Form, which reads the input before its first `await`. */
  const read = (handler: ChangeHandler, event: Parameters<ChangeHandler>[0]): void => {
    isReadingRef.current = true;
    void handler(event);
    isReadingRef.current = false;
  };

  /** Reports a change without an event: text that is incomplete or erased, while the value stays "". */
  const reportMissedChange = (): void => {
    const isKnownInvalid = (getValues(name) as unknown) === INVALID_INPUT;
    if (inputRef.current && isInvalid() !== isKnownInvalid) {
      read(registration.onChange, { target: inputRef.current, type: "change" });
    }
  };

  // The Enter key submits without a blur. This listener runs before the submit handler of React.
  useEffect(() => {
    const form = inputRef.current?.form;
    form?.addEventListener("submit", reportMissedChange, true);
    return () => form?.removeEventListener("submit", reportMissedChange, true);
  });

  return (
    <FieldFrame<Values> {...{ name, label, hint, required, styles, start, end, id }}>
      {(controlProps) => (
        <input
          {...inputProps}
          {...controlProps}
          type={type}
          {...registration}
          onChange={(event) => read(registration.onChange, event)}
          onBlur={(event) => {
            reportMissedChange();
            read(registration.onBlur, event);
          }}
          ref={(element) => {
            inputRef.current = element;
            ref(element);
          }}
        />
      )}
    </FieldFrame>
  );
};
