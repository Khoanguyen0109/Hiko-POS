// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps, ReactElement } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import ShiftCheckoutModal from "./ShiftCheckoutModal";

const { submitCheckout, updateCheckout, refetchPreview, refetchMyShifts, query, enqueueSnackbar } = vi.hoisted(() => ({
  submitCheckout: vi.fn(),
  updateCheckout: vi.fn(),
  refetchPreview: vi.fn(),
  refetchMyShifts: vi.fn(),
  query: { preview: undefined as object | undefined },
  enqueueSnackbar: vi.fn(),
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("react-redux", () => ({ useDispatch: vi.fn(), useSelector: vi.fn() }));
vi.mock("@/redux/api/endpoints", () => ({
  useGetShiftCheckoutPreviewQuery: () => ({
    data: query.preview,
    currentData: query.preview,
    isLoading: false,
    isFetching: false,
    refetch: refetchPreview,
  }),
  useSubmitShiftCheckoutMutation: () => [submitCheckout, { isLoading: false }],
  useUpdateShiftCheckoutMutation: () => [updateCheckout, { isLoading: false }],
  useGetMyShiftCheckoutsTodayQuery: () => ({ refetch: refetchMyShifts }),
}));

const preview = {
  schedule: { _id: "p1", shiftTemplate: { name: "Morning", startTime: "07:00", endTime: "12:00" } },
  member: { _id: "m1", name: "Lan" },
  checkIn: { openingCash: 1159000 },
  expectedCash: 2345000,
  expectedBanking: 780000,
  totalBill: 3125000,
  orderCount: 42,
  existingCheckout: null,
  canManage: true,
};
const checkout = {
  _id: "k1",
  expectedCash: 2345000,
  expectedBanking: 780000,
  totalBill: 3125000,
  orderCount: 42,
  countedCash: 3500000,
  countedBanking: 780000,
  cashDifference: -4000,
  bankingDifference: 0,
  status: "mismatch",
  notes: "Short on coins",
};
const onClose = vi.fn();
const onSuccess = vi.fn();
const modal = (props: Partial<ComponentProps<typeof ShiftCheckoutModal>> = {}): ReactElement => (
  <ShiftCheckoutModal
    isOpen
    onClose={onClose}
    scheduleId="p1"
    memberId="m1"
    refreshDate="2026-12-26"
    onSuccess={onSuccess}
    {...props}
  />
);
/** In the order of the form: opening cash while editing, then cash and banking. */
const amounts = (): HTMLInputElement[] => screen.getAllByRole("spinbutton");
const notes = (): HTMLTextAreaElement => screen.getByPlaceholderText("Optional notes for this shift...");
const type = (input: HTMLElement, value: string): void => {
  fireEvent.change(input, { target: { value } });
};
const click = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};
/** The text of the element around a label. `Intl` puts a no-break space before the currency. */
const textNear = (label: string): string =>
  (screen.getByText(label).parentElement?.textContent ?? "").replace(/\u00a0/g, " ");
const shownText = (): string => (document.body.textContent ?? "").replace(/\u00a0/g, " ");

beforeEach(() => {
  vi.resetAllMocks();
  query.preview = preview;
  submitCheckout.mockReturnValue({ unwrap: () => Promise.resolve({ status: "balanced" }) });
  updateCheckout.mockReturnValue({ unwrap: () => Promise.resolve({ status: "mismatch" }) });
});

afterEach(cleanup);

test("submits a count that matches", async () => {
  render(modal());
  expect(screen.getByText("Staff: Lan")).toBeTruthy();
  expect(screen.queryByText("Cash diff")).toBeNull();
  // The opening 1.159.000 plus 2.345.000 of sales: 7 x 500.000 + 2 x 2.000
  type(amounts()[0], "3504000");
  expect(shownText()).toContain("Shift collected: 2.345.000 ₫ (drawer 3.504.000 ₫ − opening 1.159.000 ₫)");
  expect(textNear("Cash diff")).toBe("Cash diffMatch");
  expect(textNear("Banking diff")).toBe("Banking diff-780.000 ₫");
  type(amounts()[1], "780000");
  expect(textNear("Banking diff")).toBe("Banking diffMatch");
  expect(screen.queryByText(/Totals do not match/)).toBeNull();
  await click("Submit checkout");
  expect(submitCheckout).toHaveBeenCalledExactlyOnceWith({
    scheduleId: "p1",
    memberId: "m1",
    countedCash: 3504000,
    countedBanking: 780000,
    notes: "",
  });
  expect(enqueueSnackbar).toHaveBeenCalledWith(
    "Shift checkout submitted — totals match",
    expect.objectContaining({ variant: "success" })
  );
  expect(onSuccess).toHaveBeenCalledOnce();
  expect(refetchMyShifts).toHaveBeenCalledOnce();
  expect(refetchPreview).toHaveBeenCalledOnce();
  expect(onClose).not.toHaveBeenCalled();
});

test("needs notes of 3 characters when a total differs by one banknote", async () => {
  render(modal({ memberId: null as never }));
  type(amounts()[0], "3503000");
  type(amounts()[1], "780000");
  expect(textNear("Cash diff")).toBe("Cash diff-1.000 ₫");
  expect(screen.getByText(/Totals do not match/)).toBeTruthy();
  type(notes(), " ab ");
  await click("Submit checkout");
  expect(submitCheckout).not.toHaveBeenCalled();
  type(notes(), " abc ");
  await click("Submit checkout");
  expect(submitCheckout).toHaveBeenCalledExactlyOnceWith({
    scheduleId: "p1",
    memberId: undefined,
    countedCash: 3503000,
    countedBanking: 780000,
    notes: "abc",
  });
});

test("zero is a count, and an empty amount is not", async () => {
  query.preview = { ...preview, checkIn: null, expectedCash: 0, expectedBanking: 0, totalBill: 0, orderCount: 0 };
  render(modal());
  type(amounts()[0], "0");
  await click("Submit checkout");
  expect(submitCheckout).not.toHaveBeenCalled();
  type(amounts()[1], "0");
  expect(textNear("Cash diff")).toBe("Cash diffMatch");
  await click("Submit checkout");
  expect(submitCheckout).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ countedCash: 0, countedBanking: 0, notes: "" })
  );
});

test("a drawer with less than the opening cash gives a negative amount", () => {
  render(modal());
  type(amounts()[0], "1000000");
  expect(shownText()).toContain("Shift collected: -159.000 ₫");
  expect(textNear("Cash diff")).toBe("Cash diff-2.504.000 ₫");
});

test.each(["-1000", "350.000", "1500"])("refuses the amount %j", async (value) => {
  render(modal());
  type(amounts()[0], value);
  type(amounts()[1], "780000");
  type(notes(), "Explained");
  await click("Submit checkout");
  expect(submitCheckout).not.toHaveBeenCalled();
});

test("only shows the totals to someone who cannot submit", () => {
  query.preview = { ...preview, canManage: false };
  render(modal());
  expect(screen.getByText("Checkout not submitted yet.")).toBeTruthy();
  expect(screen.queryByRole("spinbutton")).toBeNull();
});

test("shows a submitted checkout, which only an editor can change", async () => {
  query.preview = { ...preview, existingCheckout: checkout };
  const { rerender } = render(modal());
  expect(screen.getByText("Checkout details")).toBeTruthy();
  expect(textNear("Cash difference")).toBe("Cash difference-4.000 ₫");
  expect(textNear("Banking difference")).toBe("Banking differenceMatch");
  expect(screen.getByText("Short on coins")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Edit checkout" })).toBeNull();
  await click("Done");
  expect(onClose).toHaveBeenCalledOnce();
  rerender(modal({ canEditCheckout: true }));
  expect(screen.getByRole("button", { name: "Edit checkout" })).toBeTruthy();
});

test("edits the count and the opening cash", async () => {
  query.preview = { ...preview, existingCheckout: checkout };
  render(modal({ canEditCheckout: true }));
  await click("Edit checkout");
  expect(amounts().map(({ value }) => value)).toEqual(["1159000", "3500000", "780000"]);
  expect(notes().value).toBe("Short on coins");
  type(amounts()[0], "1155000");
  expect(textNear("Cash diff")).toBe("Cash diffMatch");
  type(notes(), "");
  await click("Save changes");
  expect(updateCheckout).toHaveBeenCalledExactlyOnceWith({
    id: "k1",
    countedCash: 3500000,
    countedBanking: 780000,
    notes: "",
    openingCash: 1155000,
  });
  expect(enqueueSnackbar).toHaveBeenCalledWith(
    "Shift checkout submitted — totals do not match",
    expect.objectContaining({ variant: "warning" })
  );
  expect(screen.getByText("Checkout details")).toBeTruthy();
});

test("leaves the opening cash out without a check-in", async () => {
  query.preview = { ...preview, checkIn: null, existingCheckout: checkout };
  render(modal({ canEditCheckout: true }));
  await click("Edit checkout");
  expect(amounts()).toHaveLength(2);
  await click("Save changes");
  expect(updateCheckout).toHaveBeenCalledExactlyOnceWith({
    id: "k1",
    countedCash: 3500000,
    countedBanking: 780000,
    notes: "Short on coins",
  });
});

test("cancelling an edit drops the changes", async () => {
  query.preview = { ...preview, existingCheckout: checkout };
  render(modal({ canEditCheckout: true }));
  await click("Edit checkout");
  type(amounts()[1], "0");
  await click("Cancel");
  await click("Edit checkout");
  expect(amounts()[1].value).toBe("3500000");
});

test("keeps the count when saving fails", async () => {
  submitCheckout.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Checkout already submitted" } }) });
  render(modal());
  type(amounts()[0], "3504000");
  type(amounts()[1], "780000");
  await click("Submit checkout");
  expect(enqueueSnackbar).toHaveBeenCalledWith("Checkout already submitted", expect.objectContaining({ variant: "error" }));
  expect(amounts()[0].value).toBe("3504000");
  expect(onSuccess).not.toHaveBeenCalled();
});

test("starts empty when it opens again", () => {
  const { rerender } = render(modal());
  type(amounts()[0], "3504000");
  rerender(modal({ isOpen: false }));
  rerender(modal());
  expect(amounts()[0].value).toBe("");
});

// From here on: rules that the form did not have before.

test("a double tap submits once", async () => {
  render(modal());
  type(amounts()[0], "3504000");
  type(amounts()[1], "780000");
  const button = screen.getByRole("button", { name: "Submit checkout" });
  await act(async () => {
    fireEvent.click(button);
    fireEvent.click(button);
  });
  expect(submitCheckout).toHaveBeenCalledOnce();
});

test("shows errors under the fields, and drops the one about the notes once the count matches", async () => {
  render(modal());
  type(amounts()[1], "780000");
  await click("Submit checkout");
  expect(screen.getByText("Enter the cash in the drawer")).toBeTruthy();
  await act(async () => type(amounts()[0], "3503000"));
  await click("Submit checkout");
  expect(screen.getByText(/Please add notes explaining the difference/)).toBeTruthy();
  await act(async () => type(amounts()[0], "3504000"));
  expect(screen.queryByText(/Please add notes explaining the difference/)).toBeNull();
});

test("reports a save that ends after closing as saved", async () => {
  let finish = (): void => undefined;
  submitCheckout.mockReturnValue({
    unwrap: () => new Promise((resolve) => (finish = () => resolve({ status: "balanced" }))),
  });
  // Refetching a query that is no longer used throws.
  refetchPreview.mockImplementation(() => {
    throw new Error("Cannot refetch");
  });
  const { rerender } = render(modal());
  type(amounts()[0], "3504000");
  type(amounts()[1], "780000");
  await click("Submit checkout");
  rerender(modal({ isOpen: false }));
  await act(async () => finish());
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith(
    "Shift checkout submitted — totals match",
    expect.objectContaining({ variant: "success" })
  );
  expect(onSuccess).toHaveBeenCalledOnce();
});

test("shows nothing of the shift before while another one loads", () => {
  const { rerender } = render(modal());
  query.preview = undefined;
  rerender(modal({ scheduleId: "p2" }));
  expect(screen.queryByRole("spinbutton")).toBeNull();
  query.preview = { ...preview, expectedCash: 1000 };
  rerender(modal({ scheduleId: "p2" }));
  expect(amounts()[0].value).toBe("");
});

test("uses a check-in that arrives while the form is open, and keeps the count", async () => {
  query.preview = { ...preview, checkIn: null };
  const { rerender } = render(modal());
  type(amounts()[0], "3504000");
  type(amounts()[1], "780000");
  await click("Submit checkout");
  expect(screen.getByText(/Please add notes explaining the difference/)).toBeTruthy();

  query.preview = preview;
  await act(async () => rerender(modal()));
  expect(amounts().map(({ value }) => value)).toEqual(["3504000", "780000"]);
  expect(textNear("Cash diff")).toBe("Cash diffMatch");
  expect(screen.queryByText(/Please add notes explaining the difference/)).toBeNull();
  await click("Submit checkout");
  expect(submitCheckout).toHaveBeenCalledExactlyOnceWith({
    scheduleId: "p1",
    memberId: "m1",
    countedCash: 3504000,
    countedBanking: 780000,
    notes: "",
  });
});

test("an opening cash that is not shown is not checked", async () => {
  query.preview = { ...preview, checkIn: { openingCash: 1159500 }, expectedCash: 2344500 };
  render(modal());
  type(amounts()[0], "3504000");
  type(amounts()[1], "780000");
  await click("Submit checkout");
  expect(submitCheckout).toHaveBeenCalledOnce();
});

test("an edit takes over a check-in that arrives later, but keeps what is typed", async () => {
  query.preview = { ...preview, checkIn: null, existingCheckout: checkout };
  const { rerender } = render(modal({ canEditCheckout: true }));
  await click("Edit checkout");
  type(amounts()[0], "3504000");
  query.preview = { ...preview, existingCheckout: checkout };
  await act(async () => rerender(modal({ canEditCheckout: true })));
  expect(amounts().map(({ value }) => value)).toEqual(["1159000", "3504000", "780000"]);
  expect(textNear("Cash diff")).toBe("Cash diffMatch");

  type(amounts()[0], "1158000");
  query.preview = { ...preview, checkIn: { openingCash: 1160000 }, existingCheckout: checkout };
  await act(async () => rerender(modal({ canEditCheckout: true })));
  expect(amounts()[0].value).toBe("1158000");
});
