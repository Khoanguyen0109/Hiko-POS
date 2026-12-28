// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { useFieldArray } from "react-hook-form";
import { afterEach, expect, test } from "vitest";
import { z } from "zod";
import { FormError, FormSheet, TextField, requiredText, useZodForm } from ".";

const schema = z.object({
  items: z.array(z.object({ name: requiredText("Enter a name") })).min(1, "Add an item"),
  days: z.array(z.string()).min(1, "Choose a day"),
});

type FormInput = z.input<typeof schema>;

const ListSheet = (): ReactElement => {
  const form = useZodForm(schema, { defaultValues: { items: [], days: [] } });
  const { fields, append } = useFieldArray({ control: form.control, name: "items" });
  return (
    <FormSheet form={form} recordKey={null} onSubmit={() => undefined} isOpen onClose={() => undefined} title="List">
      {fields.map((field, index) => (
        <TextField<FormInput> key={field.id} name={`items.${index}.name`} label="Name" />
      ))}
      <button type="button" onClick={() => append({ name: "" })}>
        Add
      </button>
      <FormError<FormInput> name="items" />
      <FormError<FormInput> name="days" />
    </FormSheet>
  );
};

afterEach(cleanup);

test("shows the errors of a field array and of a plain list, until they are fixed", async () => {
  render(<ListSheet />);
  expect(screen.queryByRole("alert")).toBeNull();

  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
  });
  expect(screen.getAllByRole("alert").map((alert) => alert.textContent)).toEqual(["Add an item", "Choose a day"]);

  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
  });
  expect(screen.getAllByRole("alert").map((alert) => alert.textContent)).toEqual(["Choose a day"]);
});
