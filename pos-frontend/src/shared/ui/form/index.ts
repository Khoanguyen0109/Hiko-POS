/**
 * How to write a form. `components/spending/VendorModal.tsx` is the reference.
 *
 * 1. `<name>Schema.ts`, next to the component, holds everything that is not UI:
 *    - the Zod schema. Every text, number, date and time input holds a string, so use
 *      `requiredText`, `requiredNumber`, `optionalNumber`, `requiredDate`, `optionalDate`,
 *      `requiredTime`, `optionalTime`, `optionalUrl` and `optionalImageUrl`. Put a rule about several fields in a
 *      `superRefine`, with the `path` of the field that shows the error.
 *    - `type FormInput = z.input<typeof schema>` (what the inputs hold) and
 *      `type FormValues = z.output<typeof schema>` (what submit gets).
 *    - `toFormValues(record | null)`: the values to start from, with a value for every field.
 *    - `toPayload(values, mode)`: the request body. Create omits empty fields (`omitEmpty`);
 *      update sends them in the form with which the endpoint clears a field.
 * 2. The component calls `useZodForm(schema, { values: toFormValues(record) })` and renders a
 *    `FormSheet` with fields and the id of the record as `recordKey`. A change in `values` replaces what the user typed, so for a record
 *    that can refetch while the form is open, add `resetOptions: { keepDirtyValues: true }`.
 *    Opening the sheet always starts from the saved values. Close it between two records, or
 *    give the form component the record's id as `key`; otherwise the typed text moves along.
 * 3. `onSubmit={async (values, sheet) => ...}` sends `toPayload(values, mode)`. It ends with
 *    `sheet.close()`, or reports a failure with `useNotify` and `sheet.showError(message)`. Do not
 *    call `onClose` or `form.setError("root")` there: the user can close the sheet during a save
 *    and open another record, and only the functions of `sheet` leave that one alone. If the same
 *    record is opened again, it is locked until the save ends; then it closes or shows the error.
 *
 * Good to know:
 * - Name the form type to have field names checked: `<TextField<FormInput> name="phone" />`.
 * - Read live values with `useWatch({ control: form.control, name })`, in a small component of
 *   its own if possible, because it renders again on every key press.
 * - Fields look `outlined` by default. If the form looks different, pass `fieldStyles` to the
 *   sheet: `{ look: "boxed" }`, or classes for single parts. `styles` does the same for one field.
 * - After a failed submit, typing validates only that field. If a rule involves a second field,
 *   call `form.trigger("other")` in `onChange` once `form.formState.isSubmitted`.
 * - An error whose path has no field, such as a rule about a whole list, is only visible with
 *   `<FormError<FormInput> name="items" />`.
 * - While a number is empty or invalid, `superRefine` still runs and sees NaN. Write the rule as
 *   what is wrong, with `<`, `<=`, `>`, `>=` or `===` (`if (max < min) addIssue`): these are false
 *   for NaN. But `value !== other` and `!value` are true for NaN, so such a rule needs a
 *   `Number.isNaN(value)` guard, or it adds a second error.
 *   A failed `z.enum`, `z.literal` or type check does stop it. For a select that must have a
 *   choice, use `z.string().min(1, "...")`, or put the rule in a schema of its own.
 * - A date, time or number can be incomplete, such as a date without a year. The browser gives ""
 *   for it, as for an empty input, and `FormSheet` turns off the check of the browser. Saving that
 *   would clear the stored value. So use `DateField`, `TimeField` and `NumberField`, never a plain
 *   input or `useController`: they give the schema a special value for it. The functions above refuse
 *   it ("Enter a valid date"), but a plain `z.string()` lets it through, so never use that for these
 *   fields, except with `checkField`. The text stays visible, and is checked again on blur and submit.
 * - In a rule about several fields, a missing or incomplete date or time is "":
 *   `if (start && end && end < start) addIssue`.
 * - Do not read `event.target.value` or `useWatch` of these fields as a valid value without a check.
 * - A field that is only shown for some choice of another one keeps its text while hidden, so it
 *   must not be checked then. Use `checkField` in a `superRefine`, and convert it in `toPayload`.
 * - `isFooterPinned` keeps the buttons below the scrolling body. For other buttons, pass
 *   `footer={({ submitProps, isBusy }) => ...}` and spread `submitProps` on the submit button.
 * - Until a save from an earlier opening ends and its result is loaded, the sheet shows "Saving..."
 *   and cannot submit. So the page must pass on the refetched record: see `useEditedRecord`.
 * - Render a second sheet next to the first `FormSheet`, not inside it: HTML has no nested forms.
 * - Outside a sheet, wrap the fields in `FormProvider` and a `<form noValidate>`, and provide
 *   styles with `FieldStylesContext`. `useSubmitOnce` keeps a double tap from saving twice.
 * - For other inputs (autocomplete, radio group, colors), use `useController` inside `FieldFrame`.
 */
export { CheckboxField } from "./CheckboxField";
export { DateField } from "./DateField";
export { FieldFrame } from "./FieldFrame";
export { FieldStylesContext } from "./fieldStyles";
export type { FieldStyles } from "./fieldStyles";
export { FormError } from "./FormError";
export { FormSheet } from "./FormSheet";
export type { SubmittedSheet } from "./FormSheet";
export {
  checkField,
  hasMoreThanTwoDecimals,
  omitEmpty,
  optionalDate,
  optionalImageUrl,
  optionalNumber,
  optionalTime,
  optionalUrl,
  requiredDate,
  requiredNumber,
  requiredText,
  requiredTime,
} from "./formValues";
export { IconLabel } from "./IconLabel";
export { NumberField } from "./NumberField";
export { SelectField } from "./SelectField";
export { TextareaField } from "./TextareaField";
export { TextField } from "./TextField";
export { TimeField } from "./TimeField";
export { useServerValues } from "./useServerValues";
export { useSubmitOnce } from "./useSubmitOnce";
export { useZodForm } from "./useZodForm";
