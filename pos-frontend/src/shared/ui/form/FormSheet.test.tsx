// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { z } from "zod";
import {
  CheckboxField,
  DateField,
  FormSheet,
  NumberField,
  SelectField,
  TextareaField,
  TextField,
  optionalNumber,
  requiredNumber,
  requiredText,
  useZodForm,
} from ".";

const schema = z.object({
  name: requiredText("Enter a name"),
  price: requiredNumber("Enter a price").pipe(z.number().min(0, "Price cannot be negative")),
  stock: optionalNumber(),
  unit: z.string().min(1, "Choose a unit"),
  date: z.string(),
  notes: z.string(),
  isActive: z.boolean(),
});

type FormInput = z.input<typeof schema>;

const item: FormInput = {
  name: "Matcha",
  price: "12.5",
  stock: "",
  unit: "kg",
  date: "2026-12-26",
  notes: "Keep dry",
  isActive: true,
};
const emptyItem: FormInput = { name: "", price: "", stock: "", unit: "", date: "", notes: "", isActive: false };
const units = [
  { value: "kg", label: "Kilogram" },
  { value: "l", label: "Litre" },
];

const onSubmit = vi.fn<(values: z.output<typeof schema>) => Promise<void> | void>();

interface ItemSheetProps {
  values?: FormInput;
  isOpen?: boolean;
  readOnly?: boolean;
  options?: typeof units;
  rootError?: string;
}

const ItemSheet = ({
  values = item,
  isOpen = true,
  readOnly = false,
  options = units,
  rootError,
}: ItemSheetProps): ReactElement => {
  const form = useZodForm(schema, { values });
  return (
    <FormSheet
      form={form}
      onSubmit={(output) => {
        if (rootError) form.setError("root", { message: rootError });
        return onSubmit(output);
      }}
      isOpen={isOpen}
      onClose={() => undefined}
      title="Item"
      readOnly={readOnly}
    >
      <TextField<FormInput> name="name" label="Name" hint="As on the invoice" required />
      <NumberField<FormInput> name="price" label="Price" />
      <NumberField<FormInput> name="stock" label="Stock" inputMode="numeric" />
      <SelectField<FormInput> name="unit" label="Unit" options={options} placeholder="Select a unit" />
      <DateField<FormInput> name="date" label="Date" />
      <TextareaField<FormInput> name="notes" label="Notes" />
      <CheckboxField<FormInput> name="isActive" label="Active" />
    </FormSheet>
  );
};

// The label of a required field ends with a star.
const field = (label: string): HTMLInputElement =>
  screen.getByLabelText<HTMLInputElement>(new RegExp(`^${label}( \\*)?$`));

const type = (label: string, value: string): void => {
  fireEvent.change(field(label), { target: { value } });
};

const save = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
  });
};

beforeEach(() => {
  onSubmit.mockReset();
});

afterEach(cleanup);

test("submits the parsed values of every field", async () => {
  render(<ItemSheet />);
  type("Price", "0");
  type("Unit", "l");
  type("Date", "2026-12-31");
  fireEvent.click(field("Active"));
  await save();

  expect(onSubmit).toHaveBeenCalledOnce();
  expect(onSubmit.mock.calls[0][0]).toEqual({
    name: "Matcha",
    price: 0,
    stock: null,
    unit: "l",
    date: "2026-12-31",
    notes: "Keep dry",
    isActive: false,
  });
});

test("links errors to their fields, and focuses the first invalid one", async () => {
  render(<ItemSheet values={emptyItem} />);
  const name = screen.getByRole("textbox", { name: "Name" });
  const describedBy = (): string | null | undefined =>
    document.getElementById(name.getAttribute("aria-describedby") ?? "")?.textContent;
  expect(describedBy()).toBe("As on the invoice");
  expect(name.getAttribute("aria-required")).toBe("true");

  await save();
  expect(onSubmit).not.toHaveBeenCalled();
  expect(describedBy()).toBe("Enter a name");
  expect(name.getAttribute("aria-invalid")).toBe("true");
  expect(document.activeElement).toBe(name);
  expect(screen.getByText("Enter a price")).toBeTruthy();
  expect(screen.getByText("Choose a unit")).toBeTruthy();

  await act(async () => type("Name", "Tea"));
  expect(describedBy()).toBe("As on the invoice");
  expect(name.hasAttribute("aria-invalid")).toBe(false);
});

test("applies number limits, and tells bad input from an empty field", async () => {
  render(<ItemSheet />);
  type("Price", "-1");
  const stock = field("Stock");
  Object.defineProperty(stock, "validity", { value: { badInput: true } });
  fireEvent.input(stock, { target: { value: "5" } });
  fireEvent.input(stock, { target: { value: "" } });
  await save();

  expect(onSubmit).not.toHaveBeenCalled();
  expect(screen.getByText("Price cannot be negative")).toBeTruthy();
  expect(screen.getByText("Enter a valid number")).toBeTruthy();
});

test("uses the keypad that fits the number", () => {
  render(<ItemSheet />);
  expect(field("Price").getAttribute("inputmode")).toBe("decimal");
  expect(field("Stock").getAttribute("inputmode")).toBe("numeric");
});

test("submits once when clicked twice", async () => {
  let finish = (): void => undefined;
  onSubmit.mockReturnValue(
    new Promise<void>((resolve) => {
      finish = resolve;
    })
  );
  render(<ItemSheet />);
  const button = screen.getByRole("button", { name: "Save" });
  await act(async () => {
    fireEvent.click(button);
    fireEvent.click(button);
  });
  expect(onSubmit).toHaveBeenCalledOnce();
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Saving..." }).disabled).toBe(true);

  await act(async () => finish());
  await save();
  expect(onSubmit).toHaveBeenCalledTimes(2);
});

test("shows the values of another record", () => {
  const { rerender } = render(<ItemSheet />);
  type("Name", "Typed");
  rerender(<ItemSheet values={{ ...item, name: "Sencha", unit: "l", isActive: false }} />);
  expect(field("Name").value).toBe("Sencha");
  expect(field("Unit").value).toBe("l");
  expect(field("Active").checked).toBe(false);
});

test("forgets typed text and errors when it is opened again", async () => {
  const { rerender } = render(<ItemSheet />);
  type("Name", "");
  await save();
  expect(screen.getByText("Enter a name")).toBeTruthy();

  rerender(<ItemSheet isOpen={false} />);
  rerender(<ItemSheet />);
  expect(field("Name").value).toBe("Matcha");
  expect(screen.queryByText("Enter a name")).toBeNull();
});

test("selects the value once its option has loaded", () => {
  const { rerender } = render(<ItemSheet options={[]} />);
  rerender(<ItemSheet />);
  expect(field("Unit").value).toBe("kg");
});

test("shows an error of the whole form, and allows another try", async () => {
  render(<ItemSheet rootError="Server is down" />);
  await save();
  expect(screen.getByRole("alert").textContent).toBe("Server is down");
  await save();
  expect(onSubmit).toHaveBeenCalledTimes(2);
});

test("cannot be edited or saved when read-only", () => {
  render(<ItemSheet readOnly />);
  expect(field("Name").matches(":disabled")).toBe(true);
  expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
});
