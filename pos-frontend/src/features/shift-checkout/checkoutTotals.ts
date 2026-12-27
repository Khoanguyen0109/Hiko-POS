import type { ShiftTotals } from "@/types/shiftCheckout";

export const getTotalBill = (totals: Partial<ShiftTotals> | null | undefined): number =>
  totals?.totalBill ?? (totals?.expectedCash ?? 0) + (totals?.expectedBanking ?? 0);

interface CountedAmounts {
  /** All cash in the drawer. */
  countedCash: number;
  countedBanking: number;
  openingCash: number;
}

interface CountResult {
  /** The cash that the shift itself brought in. */
  shiftCollectedCash: number;
  /** Negative when money is missing. */
  cashDifference: number;
  bankingDifference: number;
  isMatch: boolean;
}

/** The same calculation as the backend makes when it saves the checkout. */
export const compareCount = (
  { countedCash, countedBanking, openingCash }: CountedAmounts,
  { expectedCash, expectedBanking }: Pick<ShiftTotals, "expectedCash" | "expectedBanking">
): CountResult => {
  const shiftCollectedCash = countedCash - openingCash;
  const cashDifference = shiftCollectedCash - expectedCash;
  const bankingDifference = countedBanking - expectedBanking;
  return {
    shiftCollectedCash,
    cashDifference,
    bankingDifference,
    isMatch: cashDifference === 0 && bankingDifference === 0,
  };
};
