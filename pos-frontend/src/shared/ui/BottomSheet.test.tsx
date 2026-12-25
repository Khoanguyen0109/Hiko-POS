// @vitest-environment jsdom
import { StrictMode, useState } from "react";
import type { ReactElement } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { BottomSheet } from "./BottomSheet";

interface PageProps {
  autoFocusInput?: boolean;
}

/** A page with a sheet, which can open a second sheet on top. */
const Page = ({ autoFocusInput = false }: PageProps): ReactElement => {
  const [openSheets, setOpenSheets] = useState(0);
  return (
    <>
      <button type="button" onClick={() => setOpenSheets(1)}>
        Open first
      </button>
      <BottomSheet isOpen={openSheets > 0} onClose={() => setOpenSheets(0)} title="First">
        <input aria-label="Name" autoFocus={autoFocusInput} />
        <button type="button" onClick={() => setOpenSheets(2)}>
          Open second
        </button>
      </BottomSheet>
      <BottomSheet isOpen={openSheets > 1} onClose={() => setOpenSheets(1)} title="Second" />
    </>
  );
};

const click = (button: HTMLElement): void => {
  // A real click focuses the button first; fireEvent does not.
  button.focus();
  fireEvent.click(button);
};
const open = (name: string): void => click(screen.getByRole("button", { name }));
const dialog = (name: string): HTMLElement => screen.getByRole("dialog", { name });
const close = (name: string): void =>
  click(within(dialog(name)).getByRole("button", { name: "Close" }));

afterEach(cleanup);

test("the title names the dialog", () => {
  render(<BottomSheet isOpen onClose={() => undefined} title={<h2>Edit ticket</h2>} />);
  expect(dialog("Edit ticket")).toBeTruthy();
});

test("moves focus to the sheet, and back to the opener on close", () => {
  render(<Page />);
  open("Open first");
  expect(document.activeElement).toBe(dialog("First"));

  close("First");
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Open first" }));
});

test("leaves focus on an autoFocus input, and still returns it to the opener", () => {
  render(<Page autoFocusInput />);
  open("Open first");
  expect(document.activeElement).toBe(screen.getByLabelText("Name"));

  close("First");
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Open first" }));
});

test("closing a sheet on top returns focus to the sheet below", () => {
  render(<Page autoFocusInput />);
  open("Open first");
  open("Open second");
  expect(document.activeElement).toBe(dialog("Second"));

  close("Second");
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Open second" }));
});

test("does not take focus again when the sheet re-renders", () => {
  const { rerender } = render(<BottomSheet isOpen onClose={() => undefined} title="First" />);
  const outside = document.body.appendChild(document.createElement("button"));
  outside.focus();
  rerender(<BottomSheet isOpen onClose={() => undefined} title="Renamed" />);
  expect(document.activeElement).toBe(outside);
  outside.remove();
});

test("does not take focus back from an element focused while closing", () => {
  const Closing = (): ReactElement => {
    const [isOpen, setIsOpen] = useState(true);
    return isOpen ? (
      <BottomSheet isOpen onClose={() => setIsOpen(false)} title="First" />
    ) : (
      <input aria-label="Next" autoFocus />
    );
  };
  const opener = document.body.appendChild(document.createElement("button"));
  opener.focus();
  render(<Closing />);
  close("First");
  expect(document.activeElement).toBe(screen.getByLabelText("Next"));
  opener.remove();
});

test("keeps autoFocus under StrictMode when mounted open", () => {
  render(
    <StrictMode>
      <BottomSheet isOpen onClose={() => undefined} title="First">
        <input aria-label="Name" autoFocus />
      </BottomSheet>
    </StrictMode>
  );
  expect(document.activeElement).toBe(screen.getByLabelText("Name"));
});
