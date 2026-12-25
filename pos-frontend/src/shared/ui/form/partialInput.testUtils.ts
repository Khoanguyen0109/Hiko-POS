import { fireEvent } from "@testing-library/react";

interface PartialInput {
  /** False once a value was typed or set, which replaces the partial text in a browser. */
  isPartial: () => boolean;
  /** Types the missing part. */
  complete: (value: string) => void;
  /** Erases the rest. The value stays "", so React gets no change event. */
  erase: () => void;
}

/**
 * For tests: makes a date, time or number input partly filled, as after erasing the year. jsdom has
 * no parts, so this imitates a browser: the value is "", and only `validity.badInput` tells it from empty.
 */
export const makePartial = (input: HTMLInputElement): PartialInput => {
  let isPartial = true;
  Object.defineProperty(input, "validity", { configurable: true, get: () => ({ badInput: isPartial }) });
  fireEvent.input(input, { target: { value: "" } });

  const valueProperty = Object.getOwnPropertyDescriptor(input, "value");
  Object.defineProperty(input, "value", {
    configurable: true,
    get: () => valueProperty?.get?.call(input) as unknown,
    set: (value: string) => {
      isPartial = false;
      valueProperty?.set?.call(input, value);
    },
  });
  return {
    isPartial: () => isPartial,
    complete: (value) => {
      isPartial = false;
      fireEvent.input(input, { target: { value } });
    },
    erase: () => {
      isPartial = false;
    },
  };
};
