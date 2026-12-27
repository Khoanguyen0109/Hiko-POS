// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { BRAND_PRIMARY } from "@/constants/colors";
import { makePartial } from "@/shared/ui/form/partialInput.testUtils";
import ShiftTemplateModal from "./ShiftTemplateModal";

const { createTemplate, updateTemplate, enqueueSnackbar } = vi.hoisted(() => ({
  createTemplate: vi.fn(),
  updateTemplate: vi.fn(),
  enqueueSnackbar: vi.fn(),
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/redux/api/endpoints", () => ({
  useCreateShiftTemplateMutation: () => [createTemplate, { isLoading: false }],
  useUpdateShiftTemplateMutation: () => [updateTemplate, { isLoading: false }],
}));

const details = {
  name: "Morning Shift",
  shortName: "MORNING",
  startTime: "07:00",
  endTime: "12:30",
  color: "#FF6B6B",
  description: "Opens the store",
};
const template = { _id: "template-1", ...details, isActive: true };
const onClose = vi.fn();

const type = (name: string, value: string): void => {
  const input = document.querySelector(`[name="${name}"]`);
  if (!input) throw new Error(`No input ${name}`);
  fireEvent.change(input, { target: { value } });
};

const save = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

const openCreate = (): void => {
  render(<ShiftTemplateModal isOpen onClose={onClose} mode="create" />);
};

const openEdit = (): void => {
  render(<ShiftTemplateModal isOpen onClose={onClose} mode="edit" template={template} />);
};

beforeEach(() => {
  vi.resetAllMocks();
  createTemplate.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  updateTemplate.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

afterEach(cleanup);

test("creates a template with every field, as typed", async () => {
  openCreate();
  const { color, ...texts } = { ...details, shortName: "morning" };
  for (const [name, value] of Object.entries(texts)) type(name, value);
  fireEvent.click(screen.getByTitle("Red"));
  await save("Create");

  expect(createTemplate).toHaveBeenCalledExactlyOnceWith({ ...texts, color });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Shift template created successfully!", { variant: "success" });
  expect(onClose).toHaveBeenCalledOnce();
});

test("a new template has the brand color", async () => {
  openCreate();
  const { name, shortName, startTime, endTime } = details;
  const texts = { name, shortName, startTime, endTime };
  for (const [field, value] of Object.entries(texts)) type(field, value);
  await save("Create");
  expect(createTemplate).toHaveBeenCalledExactlyOnceWith({ ...texts, color: BRAND_PRIMARY });
});

test("sends every field when editing, and clears the description", async () => {
  openEdit();
  type("description", "");
  await save("Update");
  expect(updateTemplate).toHaveBeenCalledExactlyOnceWith({ id: "template-1", ...details, description: "" });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Shift template updated successfully!", { variant: "success" });
});

test("shows each broken rule at its field", async () => {
  openCreate();
  await save("Create");
  for (const message of [
    "Name is required",
    "Short name is required",
    "Start time is required",
    "End time is required",
  ]) {
    expect(screen.getByText(message)).toBeTruthy();
  }
  expect(createTemplate).not.toHaveBeenCalled();
});

test("refuses an end that is not after the start", async () => {
  openEdit();
  type("endTime", "07:00");
  await save("Update");
  expect(screen.getByText("End time must be after start time")).toBeTruthy();
  expect(updateTemplate).not.toHaveBeenCalled();
});

test("tells a partly erased time from an empty one", async () => {
  openEdit();
  const input = document.querySelector<HTMLInputElement>('[name="startTime"]');
  if (!input) throw new Error("No start time");
  makePartial(input);
  await save("Update");
  expect(updateTemplate).not.toHaveBeenCalled();
  expect(screen.getByText("Enter a valid time")).toBeTruthy();
});

test("an earlier start clears the error of the end time", async () => {
  openEdit();
  type("startTime", "13:00");
  await save("Update");
  expect(screen.getByText("End time must be after start time")).toBeTruthy();
  await act(async () => type("startTime", "08:00"));
  expect(screen.queryByText("End time must be after start time")).toBeNull();
});

test("keeps the form open when saving fails", async () => {
  updateTemplate.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Name is taken" } }) });
  openEdit();
  await save("Update");
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Name is taken", { variant: "error" });
  expect(screen.getByRole("alert").textContent).toBe("Name is taken");
  expect(onClose).not.toHaveBeenCalled();
});
