// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { FormProvider } from "react-hook-form";
import { afterEach, expect, test, vi } from "vitest";
import { z } from "zod";
import { requiredText } from "./formValues";
import { TextField } from "./TextField";
import { useSubmitOnce } from "./useSubmitOnce";
import { useZodForm } from "./useZodForm";

const schema = z.object({ name: requiredText("Enter a name") });

interface TestFormProps {
  onSubmit: (values: { name: string }) => Promise<void>;
}

const TestForm = ({ onSubmit }: TestFormProps): ReactElement => {
  const form = useZodForm(schema, { defaultValues: { name: "Lan" } });
  const { handleSubmit, isSaving } = useSubmitOnce(form, onSubmit);
  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit} noValidate>
        <TextField name="name" label="Name" />
        <button type="submit">{isSaving ? "Saving" : "Save"}</button>
      </form>
    </FormProvider>
  );
};
const button = (): HTMLElement => screen.getByRole("button");

afterEach(cleanup);

test("a double tap submits once, and the next submit works again", async () => {
  let finish = (): void => undefined;
  const onSubmit = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
  render(<TestForm onSubmit={onSubmit} />);
  await act(async () => {
    fireEvent.click(button());
    fireEvent.click(button());
  });
  expect(onSubmit).toHaveBeenCalledOnce();
  expect(button().textContent).toBe("Saving");

  await act(async () => finish());
  expect(button().textContent).toBe("Save");
  await act(async () => {
    fireEvent.click(button());
  });
  expect(onSubmit).toHaveBeenCalledTimes(2);
});

test("a refused submit can be corrected", async () => {
  const onSubmit = vi.fn(() => Promise.resolve());
  render(<TestForm onSubmit={onSubmit} />);
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "" } });
  await act(async () => {
    fireEvent.click(button());
  });
  expect(screen.getByText("Enter a name")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Minh" } });
  await act(async () => {
    fireEvent.click(button());
  });
  expect(onSubmit).toHaveBeenCalledOnce();
});
