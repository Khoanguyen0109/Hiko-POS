// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps, ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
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
import type { SubmittedSheet } from ".";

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

const onSubmit = vi.fn<(values: z.output<typeof schema>, sheet: SubmittedSheet) => Promise<void> | void>();
const onClose = vi.fn();

interface ItemSheetProps
  extends Partial<Pick<ComponentProps<typeof FormSheet>, "recordKey">>,
    Pick<ComponentProps<typeof FormSheet>, "className" | "footer" | "isFooterPinned" | "children"> {
  values?: FormInput;
  isOpen?: boolean;
  readOnly?: boolean;
  options?: typeof units;
  keepDirtyValues?: boolean;
}

const ItemSheet = ({
  values = item,
  isOpen = true,
  readOnly = false,
  options = units,
  keepDirtyValues,
  recordKey = null,
  children,
  ...sheetProps
}: ItemSheetProps): ReactElement => {
  const form = useZodForm(schema, { values, resetOptions: { keepDirtyValues } });
  return (
    <FormSheet
      form={form}
      recordKey={recordKey}
      onSubmit={onSubmit}
      isOpen={isOpen}
      onClose={onClose}
      title="Item"
      readOnly={readOnly}
      {...sheetProps}
    >
      <TextField<FormInput> name="name" label="Name" hint="As on the invoice" required />
      <NumberField<FormInput> name="price" label="Price" />
      <NumberField<FormInput> name="stock" label="Stock" inputMode="numeric" />
      <SelectField<FormInput> name="unit" label="Unit" options={options} placeholder="Select a unit" />
      <DateField<FormInput> name="date" label="Date" />
      <TextareaField<FormInput> name="notes" label="Notes" />
      <CheckboxField<FormInput> name="isActive" label="Active" />
      {children}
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
  onClose.mockReset();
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

test("the placeholder of a select can only be chosen when the field is optional", () => {
  const UnitSheet = ({ value, required }: { value: string; required: boolean }): ReactElement => {
    const form = useZodForm(z.object({ unit: z.string() }), { values: { unit: value } });
    return (
      <FormSheet form={form} recordKey={null} onSubmit={() => undefined} isOpen onClose={onClose} title="Choose">
        <SelectField name="unit" label="Unit" options={units} placeholder="Select a unit" required={required} />
      </FormSheet>
    );
  };
  const placeholder = (): HTMLOptionElement => screen.getByRole("option", { name: "Select a unit" });

  const { rerender } = render(<UnitSheet value="kg" required={false} />);
  expect(placeholder().disabled).toBe(false);
  rerender(<UnitSheet value="kg" required />);
  expect(placeholder().disabled).toBe(true);
  expect(field("Unit").value).toBe("kg");

  // Without a choice, or with one that is not in the list, the first unit must not look chosen.
  rerender(<UnitSheet value="" required />);
  expect(placeholder().selected).toBe(true);
  rerender(<UnitSheet value="gram" required />);
  expect(placeholder().selected).toBe(true);
});

test("shows an error of the whole form, and allows another try", async () => {
  onSubmit.mockImplementation((_values, sheet) => sheet.showError("Server is down"));
  render(<ItemSheet />);
  await save();
  expect(screen.getByRole("alert").textContent).toBe("Server is down");
  await save();
  expect(onSubmit).toHaveBeenCalledTimes(2);
});

test("closes when the save asks for it", async () => {
  onSubmit.mockImplementation((_values, sheet) => sheet.close());
  render(<ItemSheet />);
  await save();
  expect(onClose).toHaveBeenCalledOnce();
});

test("ignores the result of a save from an earlier opening", async () => {
  let finish = (): void => undefined;
  onSubmit.mockImplementationOnce(async (_values, sheet) => {
    await new Promise<void>((resolve) => {
      finish = resolve;
    });
    sheet.showError("Server is down");
    sheet.close();
  });
  const { rerender } = render(<ItemSheet />);
  await save();
  rerender(<ItemSheet isOpen={false} />);
  rerender(<ItemSheet values={{ ...item, name: "Sencha" }} />);
  await act(async () => finish());
  expect(screen.queryByRole("alert")).toBeNull();
  expect(onClose).not.toHaveBeenCalled();

  onSubmit.mockImplementationOnce((_values, sheet) => sheet.showError("Name is taken"));
  await save();
  expect(screen.getByRole("alert").textContent).toBe("Name is taken");
});

test.each(["closed", "removed"])("a save does not close a sheet that is already %s", async (change) => {
  let finish = (): void => undefined;
  onSubmit.mockImplementation(async (_values, sheet) => {
    await new Promise<void>((resolve) => {
      finish = resolve;
    });
    sheet.close();
  });
  const { rerender } = render(<ItemSheet />);
  await save();
  // The parent can have opened another sheet by now, which shares its `onClose`.
  rerender(change === "closed" ? <ItemSheet isOpen={false} /> : <></>);
  await act(async () => finish());
  expect(onClose).not.toHaveBeenCalled();
});

test("cannot be edited or saved when read-only", () => {
  render(<ItemSheet readOnly />);
  expect(field("Name").matches(":disabled")).toBe(true);
  expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
});

test("keeps typed text when the same record is loaded again, but not for another record", () => {
  const sencha = { ...item, name: "Sencha", notes: "Green" };
  const { rerender } = render(<ItemSheet keepDirtyValues />);
  type("Name", "Typed");
  rerender(<ItemSheet keepDirtyValues values={{ ...item, notes: "Changed on the server" }} />);
  expect(field("Name").value).toBe("Typed");
  expect(field("Notes").value).toBe("Changed on the server");

  rerender(<ItemSheet keepDirtyValues isOpen={false} />);
  rerender(<ItemSheet keepDirtyValues values={sencha} />);
  expect(field("Name").value).toBe("Sencha");
  expect(field("Notes").value).toBe("Green");

  type("Name", "Typed again");
  rerender(<ItemSheet keepDirtyValues values={sencha} isOpen={false} />);
  rerender(<ItemSheet keepDirtyValues />);
  expect(field("Name").value).toBe("Matcha");
});

test("shows the saved values when a cancelled record is opened again", async () => {
  const { rerender } = render(<ItemSheet keepDirtyValues />);
  type("Name", "Typed");
  rerender(<ItemSheet keepDirtyValues isOpen={false} />);
  rerender(<ItemSheet keepDirtyValues />);
  expect(field("Name").value).toBe("Matcha");

  await save();
  expect(onSubmit.mock.calls[0][0].name).toBe("Matcha");
});

test("a pinned footer is outside the form, and still submits it once and resets it", async () => {
  let finish = (): void => undefined;
  onSubmit.mockReturnValue(
    new Promise<void>((resolve) => {
      finish = resolve;
    })
  );
  const { rerender } = render(<ItemSheet isFooterPinned />);
  const button = screen.getByRole<HTMLButtonElement>("button", { name: "Save" });
  const form = document.querySelector("form");
  expect(form?.contains(button)).toBe(false);
  expect(button.form).toBe(form);

  type("Name", "Typed");
  await act(async () => {
    fireEvent.click(button);
    fireEvent.click(button);
  });
  expect(onSubmit).toHaveBeenCalledOnce();
  expect(onSubmit.mock.calls[0][0].name).toBe("Typed");
  expect(button.disabled).toBe(true);
  await act(async () => finish());

  rerender(<ItemSheet isFooterPinned isOpen={false} />);
  rerender(<ItemSheet isFooterPinned />);
  expect(field("Name").value).toBe("Matcha");
});

test.each([false, true])("a custom footer gets the props of its submit button (pinned: %s)", async (isFooterPinned) => {
  render(
    <ItemSheet
      isFooterPinned={isFooterPinned}
      footer={({ submitProps, isBusy }) => <button {...submitProps}>{isBusy ? "Wait" : "Send"}</button>}
    />
  );
  expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
  });
  expect(onSubmit).toHaveBeenCalledOnce();
});

test("a read-only form has no pinned footer", () => {
  render(<ItemSheet isFooterPinned readOnly />);
  expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
});

test("applies className once", () => {
  render(<ItemSheet className="p-4" />);
  expect(document.querySelectorAll("form.p-4, form .p-4")).toHaveLength(1);
});

test("stays busy when another record is opened during a save", async () => {
  let finish = (): void => undefined;
  onSubmit.mockReturnValue(
    new Promise<void>((resolve) => {
      finish = resolve;
    })
  );
  const { rerender } = render(<ItemSheet />);
  await save();
  rerender(<ItemSheet isOpen={false} />);
  rerender(<ItemSheet values={{ ...item, name: "Sencha" }} />);
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Saving..." }).disabled).toBe(true);

  await act(async () => finish());
  await save();
  expect(onSubmit).toHaveBeenCalledTimes(2);
  expect(onSubmit.mock.calls[1][0].name).toBe("Sencha");
});

test("a sheet inside another submits only itself", async () => {
  // React warns about a form in a form.
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const onInnerSubmit = vi.fn();
  const InnerSheet = (): ReactElement => {
    const form = useZodForm(z.object({ code: z.string() }), { defaultValues: { code: "A1" } });
    return (
      <FormSheet form={form} recordKey={null} onSubmit={onInnerSubmit} isOpen onClose={() => undefined} title="Inner" submitText="Add">
        <TextField name="code" label="Code" />
      </FormSheet>
    );
  };
  render(
    <ItemSheet>
      <InnerSheet />
    </ItemSheet>
  );
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
  });
  expect(onInnerSubmit).toHaveBeenCalledOnce();
  expect(onSubmit).not.toHaveBeenCalled();
  consoleError.mockRestore();
});

describe.each([
  ["stays mounted", <ItemSheet key="sheet" isOpen={false} />],
  ["is removed", null],
])("a save that ends after closing, in a page where the closed form %s", (_page, closed) => {
  const sencha = { ...item, name: "Sencha" };

  /** Saves a sheet, closes it and opens the next one. Returns how to end the save. */
  const saveAndReopen = async (
    first: ReactElement,
    next: ReactElement
  ): Promise<{ succeed: () => Promise<void>; fail: () => Promise<void> }> => {
    let resolve = (): void => undefined;
    let reject = (): void => undefined;
    onSubmit.mockImplementationOnce(async (_values, sheet) => {
      try {
        await new Promise<void>((onSuccess, onFailure) => {
          resolve = onSuccess;
          reject = onFailure;
        });
        sheet.close();
      } catch {
        sheet.showError("Server is down");
      }
    });
    const { rerender } = render(<div>{first}</div>);
    await save();
    rerender(<div>{closed}</div>);
    rerender(<div>{next}</div>);
    return { succeed: () => act(async () => resolve()), fail: () => act(async () => reject()) };
  };

  test("closes the same record, which could not be edited meanwhile", async () => {
    const sheet = <ItemSheet key="sheet" recordKey="item-1" />;
    const { succeed } = await saveAndReopen(sheet, sheet);
    expect(field("Name").matches(":disabled")).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Saving..." }).disabled).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
    await succeed();
    expect(onClose).toHaveBeenCalledOnce();
  });

  test("shows a failure on the same record, which can then be edited", async () => {
    const sheet = <ItemSheet key="sheet" recordKey="item-1" />;
    const { fail } = await saveAndReopen(sheet, sheet);
    await fail();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Server is down");
    expect(field("Name").matches(":disabled")).toBe(false);
    await save();
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  test.each([
    ["another record", "item-1", "item-2"],
    ["a new record after an edit", "item-1", null],
    ["a new record after a create", null, null],
  ])("leaves %s alone", async (_name, firstKey, nextKey) => {
    for (const result of ["succeed", "fail"] as const) {
      const reopened = await saveAndReopen(
        <ItemSheet key="sheet" recordKey={firstKey} />,
        <ItemSheet key="sheet" recordKey={nextKey} values={sencha} />
      );
      expect(field("Name").matches(":disabled")).toBe(false);
      type("Name", "Typed");
      await reopened[result]();
      expect(onClose).not.toHaveBeenCalled();
      expect(screen.queryByRole("alert")).toBeNull();
      expect(field("Name").value).toBe("Typed");
      cleanup();
    }
  });

  test("does not lock a record that is only viewed", async () => {
    const { succeed } = await saveAndReopen(
      <ItemSheet key="sheet" recordKey="item-1" />,
      <ItemSheet key="sheet" recordKey="item-1" readOnly />
    );
    await succeed();
    expect(onClose).not.toHaveBeenCalled();
  });
});

test("fields stay enabled while the sheet that saves is open", async () => {
  onSubmit.mockReturnValueOnce(new Promise(() => undefined));
  render(<ItemSheet recordKey="item-9" />);
  await save();
  expect(field("Name").matches(":disabled")).toBe(false);
});
