// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import Autocomplete from "./Autocomplete";

const options = [{ value: "item-1", label: "Matcha" }];

afterEach(cleanup);

test("links its input to a form field", () => {
  const onBlur = vi.fn();
  const inputRef = vi.fn();
  render(
    <>
      <label htmlFor="item">Item</label>
      <Autocomplete
        value=""
        onChange={vi.fn()}
        options={options}
        inputProps={{ id: "item", onBlur, "aria-invalid": true, "aria-describedby": "message" }}
        inputRef={inputRef}
      />
    </>
  );
  const input = screen.getByRole("combobox", { name: "Item" });
  expect(inputRef).toHaveBeenCalledWith(input);
  expect(input.getAttribute("aria-describedby")).toBe("message");
  expect(input.parentElement?.classList.contains("border-red-500")).toBe(true);
  fireEvent.blur(input);
  expect(onBlur).toHaveBeenCalledOnce();
});

test("works without a form field", () => {
  const onChange = vi.fn();
  render(<Autocomplete name="item" value="" onChange={onChange} options={options} />);
  const input = screen.getByRole("combobox");
  expect(input.parentElement?.classList.contains("border-line")).toBe(true);
  fireEvent.focus(input);
  fireEvent.mouseDown(screen.getByRole("option", { name: "Matcha" }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith({ target: { name: "item", value: "item-1" } });
});
