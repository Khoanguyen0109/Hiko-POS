// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps, ReactElement } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import ShiftCheckInModal from "./ShiftCheckInModal";

const { submitCheckIn, refetch, enqueueSnackbar } = vi.hoisted(() => ({
  submitCheckIn: vi.fn(),
  refetch: vi.fn(),
  enqueueSnackbar: vi.fn(),
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("react-redux", () => ({ useDispatch: vi.fn(), useSelector: vi.fn() }));
vi.mock("@/redux/api/endpoints", () => ({
  useSubmitShiftCheckInMutation: () => [submitCheckIn, { isLoading: false }],
  useGetMyShiftCheckoutsTodayQuery: () => ({ refetch }),
}));

const onClose = vi.fn();
const onSuccess = vi.fn();
const modal = (props: Partial<ComponentProps<typeof ShiftCheckInModal>> = {}): ReactElement => (
  <ShiftCheckInModal
    isOpen
    onClose={onClose}
    scheduleId="p1"
    memberId="m1"
    memberName="Lan"
    shiftName="Morning"
    refreshDate="2026-12-26"
    onSuccess={onSuccess}
    {...props}
  />
);
const amount = (): HTMLInputElement => screen.getByRole("spinbutton");
const notes = (): HTMLTextAreaElement => screen.getByPlaceholderText("e.g. float from previous shift");
const type = (input: HTMLElement, value: string): void => {
  fireEvent.change(input, { target: { value } });
};
const submit = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Confirm check-in" }));
  });
};
/** `Intl` puts a no-break space before the currency. */
const shownText = (): string => (document.body.textContent ?? "").replace(/\u00a0/g, " ");

beforeEach(() => {
  vi.resetAllMocks();
  submitCheckIn.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  refetch.mockResolvedValue({});
});

afterEach(cleanup);

test("records the counted cash", async () => {
  render(modal());
  expect(document.activeElement).toBe(amount());
  expect(screen.getByText("Morning · Lan")).toBeTruthy();
  // 2 x 500.000 + 3 x 50.000 + 4 x 2.000 + 1.000
  type(amount(), "1159000");
  expect(shownText()).toContain("1.159.000 ₫");
  type(notes(), " Float ");
  await submit();
  expect(submitCheckIn).toHaveBeenCalledExactlyOnceWith({
    scheduleId: "p1",
    memberId: "m1",
    openingCash: 1159000,
    notes: "Float",
  });
  expect(enqueueSnackbar).toHaveBeenCalledWith(
    "Checked in — opening cash recorded",
    expect.objectContaining({ variant: "success" })
  );
  expect(refetch).toHaveBeenCalledOnce();
  expect(onSuccess).toHaveBeenCalledOnce();
  expect(onClose).toHaveBeenCalledOnce();
});

test("an empty drawer is zero, and the own shift has no member", async () => {
  render(modal({ memberId: null as never, refreshDate: undefined }));
  type(amount(), "0");
  expect(shownText()).toContain("0 ₫");
  await submit();
  expect(submitCheckIn).toHaveBeenCalledExactlyOnceWith({
    scheduleId: "p1",
    memberId: undefined,
    openingCash: 0,
    notes: "",
  });
  expect(refetch).not.toHaveBeenCalled();
});

// "150.000" in a number input means 150, so the step of 1.000 catches a typed separator.
test.each(["", "-1000", "150.000", "1500"])("refuses %j", async (value) => {
  render(modal());
  type(amount(), value);
  await submit();
  expect(submitCheckIn).not.toHaveBeenCalled();
});

test("stays open with the typed values when it fails", async () => {
  submitCheckIn.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Already checked in" } }) });
  render(modal());
  type(amount(), "500000");
  await submit();
  expect(enqueueSnackbar).toHaveBeenCalledWith("Already checked in", expect.objectContaining({ variant: "error" }));
  expect(onClose).not.toHaveBeenCalled();
  expect(amount().value).toBe("500000");
});

test("starts empty each time it opens", () => {
  const { rerender } = render(modal());
  type(amount(), "500000");
  rerender(modal({ isOpen: false }));
  rerender(modal());
  expect(amount().value).toBe("");
});

// From here on: rules that the form did not have before.

test("a double tap checks in once", async () => {
  render(modal());
  type(amount(), "500000");
  const button = screen.getByRole("button", { name: "Confirm check-in" });
  await act(async () => {
    fireEvent.click(button);
    fireEvent.click(button);
  });
  expect(submitCheckIn).toHaveBeenCalledOnce();
});

test("shows the error under the amount", async () => {
  render(modal());
  await submit();
  expect(screen.getByText("Enter the opening cash")).toBeTruthy();
  type(amount(), "150.000");
  await submit();
  expect(screen.getByText("Enter a multiple of 1000, without separators")).toBeTruthy();
});
