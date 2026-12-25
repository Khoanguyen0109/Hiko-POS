// @vitest-environment jsdom
import type { ReactElement } from "react";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useConfirm } from "@/shared/hooks/useConfirm";
import type { Confirm, ConfirmOptions } from "@/shared/hooks/useConfirm";
import { ConfirmProvider } from "./ConfirmProvider";

let confirm: Confirm;

const Trigger = (): ReactElement => {
  confirm = useConfirm();
  return <button type="button">Trigger</button>;
};

const ask = (options: Partial<ConfirmOptions> = {}): Promise<boolean> => {
  let answer: Promise<boolean> = Promise.resolve(false);
  act(() => {
    answer = confirm({ title: "Delete ticket", message: "Delete this ticket?", ...options });
  });
  return answer;
};

const button = (name: string): HTMLElement => screen.getByRole("button", { name });

beforeEach(() => {
  render(
    <ConfirmProvider>
      <Trigger />
    </ConfirmProvider>
  );
});

afterEach(cleanup);

test("shows the title, message and button texts", () => {
  void ask({ confirmText: "Delete", cancelText: "Keep" });

  expect(screen.getByRole("dialog", { name: "Delete ticket" })).toBeTruthy();
  expect(screen.getByText("Delete this ticket?")).toBeTruthy();
  expect(button("Delete")).toBeTruthy();
  expect(button("Keep")).toBeTruthy();
});

test("resolves to true on confirm and closes", async () => {
  const answer = ask();
  fireEvent.click(button("Confirm"));

  await expect(answer).resolves.toBe(true);
  expect(screen.queryByRole("dialog")).toBeNull();
});

test.each([
  ["the cancel button", () => fireEvent.click(button("Cancel"))],
  ["the backdrop", () => fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0])],
  ["the close button", () => fireEvent.click(screen.getAllByRole("button", { name: "Close" })[1])],
  ["Escape", () => fireEvent.keyDown(document.body, { key: "Escape" })],
  ["browser navigation", () => fireEvent.popState(window)],
])("resolves to false on %s and closes", async (_name, close) => {
  const answer = ask();
  close();

  await expect(answer).resolves.toBe(false);
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("a second request resolves the first to false and takes over the dialog", async () => {
  const first = ask();
  const second = ask({ title: "Delete order" });

  await expect(first).resolves.toBe(false);
  expect(screen.getByRole("dialog", { name: "Delete order" })).toBeTruthy();

  fireEvent.click(button("Confirm"));
  await expect(second).resolves.toBe(true);
});

test("Escape does not reach the sheet below, and works as usual once closed", () => {
  const onKeyDown = vi.fn();
  document.addEventListener("keydown", onKeyDown);
  void ask();

  fireEvent.keyDown(document.body, { key: "Escape" });
  expect(onKeyDown).not.toHaveBeenCalled();

  fireEvent.keyDown(document.body, { key: "Escape" });
  expect(onKeyDown).toHaveBeenCalledTimes(1);
  document.removeEventListener("keydown", onKeyDown);
});

test("moves focus to the safe button and returns it on close", () => {
  button("Trigger").focus();
  void ask({ tone: "danger" });
  expect(document.activeElement).toBe(button("Cancel"));

  fireEvent.click(button("Cancel"));
  expect(document.activeElement).toBe(button("Trigger"));
});

test("keeps Tab inside the dialog", () => {
  void ask();
  button("Confirm").focus();
  fireEvent.keyDown(button("Confirm"), { key: "Tab" });
  const [backdrop] = screen.getAllByRole("button", { name: "Close" });
  expect(document.activeElement).toBe(backdrop);

  fireEvent.keyDown(backdrop, { key: "Tab", shiftKey: true });
  expect(document.activeElement).toBe(button("Confirm"));
});

test("the confirm function is stable", () => {
  const before = confirm;
  void ask();
  expect(confirm).toBe(before);
});

test("useConfirm needs the provider", () => {
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
  expect(() => renderHook(() => useConfirm())).toThrow("ConfirmProvider");
  consoleError.mockRestore();
});
