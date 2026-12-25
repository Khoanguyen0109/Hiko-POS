// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import RenameNodeModal from "./RenameNodeModal";

const enqueueSnackbar = vi.hoisted(() => vi.fn());
vi.mock("notistack", () => ({ enqueueSnackbar }));

const onSubmit = vi.fn();
const onClose = vi.fn();
const node = { _id: "node-1", type: "folder" as const, title: "Drinks" };

const input = (): HTMLInputElement => screen.getByPlaceholderText<HTMLInputElement>("Enter folder title");

const save = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
  });
};

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(cleanup);

const open = (): void => {
  render(<RenameNodeModal isOpen onClose={onClose} onSubmit={onSubmit} node={node} />);
};

test("submits the trimmed new title", async () => {
  open();
  expect(screen.getByRole("dialog", { name: "Rename Folder" })).toBeTruthy();
  expect(input().value).toBe("Drinks");
  expect(document.activeElement).toBe(input());
  fireEvent.change(input(), { target: { value: " Hot drinks " } });
  await save();
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("Hot drinks");
  expect(onClose).toHaveBeenCalledOnce();
});

test("only closes when the title is the same", async () => {
  open();
  fireEvent.change(input(), { target: { value: " Drinks " } });
  await save();
  expect(onSubmit).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalledOnce();
});

test("asks for a title", async () => {
  open();
  fireEvent.change(input(), { target: { value: "" } });
  await save();
  expect(screen.getByText("Title is required")).toBeTruthy();
  expect(onSubmit).not.toHaveBeenCalled();
});

test("shows nothing without a node", () => {
  render(<RenameNodeModal isOpen onClose={onClose} onSubmit={onSubmit} node={null} />);
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("keeps the form open when renaming fails", async () => {
  onSubmit.mockRejectedValue({ data: { message: "Folder not found" } });
  open();
  fireEvent.change(input(), { target: { value: "Food" } });
  await save();
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Folder not found", { variant: "error" });
  expect(screen.getByRole("alert").textContent).toBe("Folder not found");
  expect(onClose).not.toHaveBeenCalled();
  expect(input().value).toBe("Food");
});
