// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { afterEach, expect, test } from "vitest";
import { FieldStylesContext, SelectField, TextField } from ".";
import type { FieldStyles } from ".";

const TestForm = ({ styles, children }: { styles: FieldStyles; children: ReactNode }): ReactElement => (
  <FormProvider {...useForm({ defaultValues: { name: "", unit: "" } })}>
    <FieldStylesContext.Provider value={styles}>{children}</FieldStylesContext.Provider>
  </FormProvider>
);

afterEach(cleanup);

test("a field overrides the form, and the form overrides the look", () => {
  render(
    <TestForm styles={{ control: "bg-surface-input px-3" }}>
      <TextField name="name" label="Name" styles={{ control: "px-2" }} />
    </TestForm>
  );
  const classes = [...screen.getByLabelText("Name").classList];
  expect(classes).toEqual(expect.arrayContaining(["bg-surface-input", "px-2", "py-2"]));
  expect(classes).not.toContain("bg-surface");
  expect(classes).not.toContain("px-4");
  expect(classes).not.toContain("px-3");
});

test("a boxed input shares its box with an icon, and a boxed select fills its box", () => {
  render(
    <TestForm styles={{ look: "boxed" }}>
      <TextField name="name" label="Name" start={<span>icon</span>} />
      <SelectField name="unit" label="Unit" options={[]} />
    </TestForm>
  );
  const box = screen.getByLabelText("Name").parentElement;
  expect(box).toBe(screen.getByText("icon").parentElement);
  expect([...(box?.classList ?? [])]).toEqual(expect.arrayContaining(["flex", "bg-surface-raised"]));

  const select = screen.getByLabelText("Unit");
  expect(select.classList.contains("w-full")).toBe(true);
  expect(select.parentElement?.classList.contains("flex")).toBe(false);
});
