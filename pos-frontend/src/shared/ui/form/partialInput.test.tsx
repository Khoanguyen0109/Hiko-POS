// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";
import { DateField, FormSheet, NumberField, TimeField, optionalDate, optionalNumber, requiredTime, useZodForm } from ".";
import { makePartial } from "./partialInput.testUtils";

const schema = z.object({ date: optionalDate(), time: requiredTime("Enter a time"), count: optionalNumber() });
type FormInput = z.input<typeof schema>;

const record: FormInput = { date: "2026-12-26", time: "07:00", count: "5" };
const onSubmit = vi.fn();
const onDateChange = vi.fn();

interface SheetProps {
  values?: FormInput;
  isOpen?: boolean;
  keepDirtyValues?: boolean;
}

const Sheet = ({ values = record, isOpen = true, keepDirtyValues }: SheetProps): ReactElement => {
  const form = useZodForm(schema, { values, resetOptions: { keepDirtyValues } });
  return (
    <FormSheet form={form} recordKey={null} onSubmit={onSubmit} isOpen={isOpen} onClose={() => undefined} title="Record">
      <DateField<FormInput> name="date" label="Date" onChange={onDateChange} />
      <TimeField<FormInput> name="time" label="Time" />
      <NumberField<FormInput> name="count" label="Count" />
    </FormSheet>
  );
};

const field = (label: string): HTMLInputElement => screen.getByLabelText<HTMLInputElement>(label);

const save = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
  });
};

const blur = (label: string): Promise<void> => act(async () => void fireEvent.blur(field(label)));

const errorOf = (label: string): string | null | undefined =>
  document.getElementById(field(label).getAttribute("aria-describedby") ?? "")?.textContent;

beforeEach(() => {
  onSubmit.mockReset();
  onDateChange.mockReset();
});

afterEach(cleanup);

describe.each([
  ["Date", "date", "Enter a valid date", "2026-12-31", "2026-12-31"],
  ["Time", "time", "Enter a valid time", "08:30", "08:30"],
  ["Count", "count", "Enter a valid number", "12", 12],
] as const)("a partly filled %s", (label, name, message, typed, saved) => {
  test("is refused, stays visible, and can be completed", async () => {
    render(<Sheet />);
    const partial = makePartial(field(label));
    await blur(label);
    await save();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(errorOf(label)).toBe(message);
    expect(partial.isPartial()).toBe(true);

    await act(async () => partial.complete(typed));
    expect(errorOf(label)).toBeUndefined();
    await save();
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ [name]: saved });
  });

  test("is refused when no change was reported and the focus is still in it", async () => {
    render(<Sheet values={{ ...record, [name]: "" }} />);
    const partial = makePartial(field(label));
    await save();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(errorOf(label)).toBe(message);
    expect(partial.isPartial()).toBe(true);
  });

  test("does not come along to another record without a value", async () => {
    const { rerender } = render(<Sheet />);
    const partial = makePartial(field(label));
    await save();
    rerender(<Sheet values={{ ...record, [name]: "" }} />);
    expect(partial.isPartial()).toBe(false);
    expect(errorOf(label)).toBeUndefined();
    await save();
    expect(errorOf(label)).toBe(name === "time" ? "Enter a time" : undefined);
    expect(onSubmit).toHaveBeenCalledTimes(name === "time" ? 0 : 1);
  });

  test("is replaced by the saved value when the form opens again", async () => {
    const { rerender } = render(<Sheet />);
    makePartial(field(label));
    await save();
    rerender(<Sheet isOpen={false} />);
    rerender(<Sheet />);
    expect(field(label).value).toBe(record[name]);
    await save();
    expect(onSubmit).toHaveBeenCalledOnce();
  });
});

test("a date that is erased completely after an error is saved as empty", async () => {
  render(<Sheet />);
  const partial = makePartial(field("Date"));
  await save();
  partial.erase();
  await blur("Date");
  expect(errorOf("Date")).toBeUndefined();
  await save();
  expect(onSubmit.mock.calls[0][0]).toMatchObject({ date: "" });
});

test("a date that is erased completely is also saved without leaving the field", async () => {
  render(<Sheet />);
  const partial = makePartial(field("Date"));
  await save();
  partial.erase();
  await save();
  expect(onSubmit.mock.calls[0][0]).toMatchObject({ date: "" });
});

test("a change that the browser did not report still reaches onChange, once", async () => {
  render(<Sheet values={{ ...record, date: "" }} />);
  makePartial(field("Date"));
  onDateChange.mockReset();
  await blur("Date");
  await blur("Date");
  expect(onDateChange).toHaveBeenCalledOnce();
});

test("a partial date is kept when the same record is loaded again", async () => {
  const { rerender } = render(<Sheet values={{ ...record, date: "" }} keepDirtyValues />);
  const partial = makePartial(field("Date"));
  await blur("Date");
  rerender(<Sheet values={{ ...record, date: "", count: "6" }} keepDirtyValues />);
  expect(field("Count").value).toBe("6");
  expect(partial.isPartial()).toBe(true);
  await save();
  expect(errorOf("Date")).toBe("Enter a valid date");
});
