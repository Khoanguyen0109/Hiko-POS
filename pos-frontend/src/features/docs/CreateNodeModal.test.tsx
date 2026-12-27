// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import CreateNodeModal from "./CreateNodeModal";

vi.mock("notistack", () => ({ enqueueSnackbar }));

const onSubmit = vi.fn();
const enqueueSnackbar = vi.hoisted(() => vi.fn());
const onClose = vi.fn();

const click = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(cleanup);

test("submits the trimmed title of a folder", async () => {
  render(<CreateNodeModal isOpen onClose={onClose} onSubmit={onSubmit} type="folder" parentTitle="Training" />);
  expect(screen.getByRole("dialog", { name: "New Folder" })).toBeTruthy();
  expect(screen.getByText("Training")).toBeTruthy();
  const input = screen.getByPlaceholderText("Enter folder title");
  expect(document.activeElement).toBe(input);
  fireEvent.change(input, { target: { value: " Drinks " } });
  await click("Create Folder");
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("Drinks");
  expect(onClose).toHaveBeenCalledOnce();
});

test("asks for a title", async () => {
  render(<CreateNodeModal isOpen onClose={onClose} onSubmit={onSubmit} type="doc" />);
  fireEvent.change(screen.getByPlaceholderText("Enter document title"), { target: { value: "  " } });
  await click("Create Document");
  expect(screen.getByText("Title is required")).toBeTruthy();
  expect(onSubmit).not.toHaveBeenCalled();
});

test("forgets the title when it is closed", async () => {
  const { rerender } = render(<CreateNodeModal isOpen onClose={onClose} onSubmit={onSubmit} type="doc" />);
  fireEvent.change(screen.getByPlaceholderText("Enter document title"), { target: { value: "Recipes" } });
  await click("Cancel");
  expect(onClose).toHaveBeenCalledOnce();
  rerender(<CreateNodeModal isOpen={false} onClose={onClose} onSubmit={onSubmit} type="doc" />);
  rerender(<CreateNodeModal isOpen onClose={onClose} onSubmit={onSubmit} type="doc" />);
  expect(screen.getByPlaceholderText<HTMLInputElement>("Enter document title").value).toBe("");
});

test("cannot be submitted while creating", async () => {
  onSubmit.mockReturnValue(new Promise(() => undefined));
  render(<CreateNodeModal isOpen onClose={onClose} onSubmit={onSubmit} type="doc" />);
  fireEvent.change(screen.getByPlaceholderText("Enter document title"), { target: { value: "Recipes" } });
  await click("Create Document");
  expect(screen.getByRole<HTMLButtonElement>("button", { name: /Create Document/ }).disabled).toBe(true);
  expect(onClose).not.toHaveBeenCalled();
});

test("keeps the form open when creating fails", async () => {
  onSubmit.mockRejectedValue({ data: { message: "Folder not found" } });
  render(<CreateNodeModal isOpen onClose={onClose} onSubmit={onSubmit} type="doc" />);
  fireEvent.change(screen.getByPlaceholderText("Enter document title"), { target: { value: "Recipes" } });
  await click("Create Document");
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Folder not found", { variant: "error" });
  expect(screen.getByRole("alert").textContent).toBe("Folder not found");
  expect(onClose).not.toHaveBeenCalled();
});
