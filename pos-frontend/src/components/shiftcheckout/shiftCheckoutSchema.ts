import { z } from "zod";
import type { ShiftCheckIn, ShiftCheckout, ShiftTotals } from "@/types/shiftCheckout";
import { cashAmount } from "./cashAmount";
import { compareCount } from "./checkoutTotals";

const MIN_NOTES_LENGTH = 3;

type ExpectedAmounts = Pick<ShiftTotals, "expectedCash" | "expectedBanking">;

const checkoutFields = z.object({
  openingCash: cashAmount("Enter the opening cash"),
  countedCash: cashAmount("Enter the cash in the drawer"),
  countedBanking: cashAmount("Enter the counted banking"),
  notes: z.string().trim(),
});

export type ShiftCheckoutFormInput = z.input<typeof checkoutFields>;
export type ShiftCheckoutFormValues = z.output<typeof checkoutFields>;

/** The rule about the notes depends on the expected amounts, and those can still change. */
export const createShiftCheckoutSchema = (
  expected: ExpectedAmounts
): z.ZodType<ShiftCheckoutFormValues, ShiftCheckoutFormInput> =>
  checkoutFields.superRefine((values, context) => {
    const { cashDifference, bankingDifference, isMatch } = compareCount(values, expected);
    // An amount that is missing or invalid has its own error.
    if (Number.isNaN(cashDifference) || Number.isNaN(bankingDifference)) return;
    if (!isMatch && values.notes.length < MIN_NOTES_LENGTH) {
      context.addIssue({
        code: "custom",
        path: ["notes"],
        message: `Please add notes explaining the difference (min ${MIN_NOTES_LENGTH} characters)`,
      });
    }
  });

/** The opening cash is part of every form, because the difference depends on it, but only shown in an edit. */
export const toFormValues = (checkout: ShiftCheckout | null, checkIn: ShiftCheckIn | null): ShiftCheckoutFormInput => ({
  openingCash: String(checkIn?.openingCash ?? 0),
  countedCash: checkout ? String(checkout.countedCash) : "",
  countedBanking: checkout ? String(checkout.countedBanking) : "",
  notes: checkout?.notes ?? "",
});

export type ShiftCheckoutPayload = Omit<ShiftCheckoutFormValues, "openingCash"> & { openingCash?: number };

/** `isOpeningEditable`: the opening cash was shown, so it is saved as well. */
export const toPayload = (
  { openingCash, ...counted }: ShiftCheckoutFormValues,
  isOpeningEditable: boolean
): ShiftCheckoutPayload => (isOpeningEditable ? { ...counted, openingCash } : counted);
