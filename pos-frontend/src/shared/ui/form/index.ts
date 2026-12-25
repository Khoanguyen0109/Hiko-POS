/**
 * How to write a form. `components/spending/VendorModal.tsx` is the reference.
 *
 * 1. `<name>Schema.ts`, next to the component, holds everything that is not UI:
 *    - the Zod schema. Text and number inputs hold strings, so use `requiredText`,
 *      `requiredNumber` and `optionalNumber`. Put a rule about several fields in a
 *      `superRefine`, with the `path` of the field that shows the error.
 *    - `type FormInput = z.input<typeof schema>` (what the inputs hold) and
 *      `type FormValues = z.output<typeof schema>` (what submit gets).
 *    - `toFormValues(record | null)`: the values to start from, with a value for every field.
 *    - `toPayload(values, mode)`: the request body. Create omits empty fields (`omitEmpty`);
 *      update sends them in the form with which the endpoint clears a field.
 * 2. The component calls `useZodForm(schema, { values: toFormValues(record) })` and renders a
 *    `FormSheet` with fields. A change in `values` replaces what the user typed, so for a record
 *    that can refetch while the form is open, add `resetOptions: { keepDirtyValues: true }`.
 * 3. `onSubmit` sends `toPayload(values, mode)`, and reports a failure with `useNotify` and
 *    `form.setError("root", { message })`.
 *
 * Good to know:
 * - Name the form type to have field names checked: `<TextField<FormInput> name="phone" />`.
 * - Read live values with `useWatch({ control: form.control, name })`, in a small component of
 *   its own if possible, because it renders again on every key press.
 * - Fields look `outlined` by default. If the form looks different, pass `fieldStyles` to the
 *   sheet: `{ look: "boxed" }`, or classes for single parts. `styles` does the same for one field.
 * - After a failed submit, typing validates only that field. If a rule involves a second field,
 *   call `form.trigger("other")` in `onChange` once `form.formState.isSubmitted`.
 * - Outside a sheet, wrap the fields in `FormProvider` and a `<form noValidate>`, and provide
 *   styles with `FieldStylesContext`.
 * - For other inputs (autocomplete, radio group, colors), use `useController` inside `FieldFrame`.
 */
export { CheckboxField } from "./CheckboxField";
export { DateField } from "./DateField";
export { FieldFrame } from "./FieldFrame";
export { FieldStylesContext } from "./fieldStyles";
export type { FieldStyles } from "./fieldStyles";
export { FormSheet } from "./FormSheet";
export { omitEmpty, optionalNumber, requiredNumber, requiredText } from "./formValues";
export { NumberField } from "./NumberField";
export { SelectField } from "./SelectField";
export { TextareaField } from "./TextareaField";
export { TextField } from "./TextField";
export { useZodForm } from "./useZodForm";
