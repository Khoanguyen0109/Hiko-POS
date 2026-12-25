import type { ShiftTemplate } from "./schedule";

/** What the orders of a shift add up to, in VND. */
export interface ShiftTotals {
  expectedCash: number;
  expectedBanking: number;
  /** Missing on old checkouts. */
  totalBill?: number;
  orderCount: number;
}

export interface ShiftCheckIn {
  /** Cash in the drawer when the shift started. */
  openingCash: number;
}

export interface ShiftCheckout extends ShiftTotals {
  _id: string;
  /** All cash in the drawer, with the opening cash. */
  countedCash: number;
  countedBanking: number;
  cashDifference: number;
  bankingDifference: number;
  status: "balanced" | "mismatch";
  notes?: string;
}

/** As returned by `GET /api/shift-checkout/preview/:scheduleId`. */
export interface ShiftCheckoutPreview extends ShiftTotals {
  schedule: { _id: string; shiftTemplate?: Pick<ShiftTemplate, "name" | "startTime" | "endTime"> };
  member: { _id: string; name?: string };
  checkIn: ShiftCheckIn | null;
  existingCheckout: ShiftCheckout | null;
  /** Whether the user can submit this checkout. */
  canManage: boolean;
}
