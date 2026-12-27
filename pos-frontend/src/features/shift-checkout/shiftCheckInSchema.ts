import { z } from "zod";
import { cashAmount } from "./cashAmount";

export const shiftCheckInSchema = z.object({
  openingCash: cashAmount("Enter the opening cash"),
  notes: z.string().trim(),
});

export type ShiftCheckInFormInput = z.input<typeof shiftCheckInSchema>;
export type ShiftCheckInFormValues = z.output<typeof shiftCheckInSchema>;

export const EMPTY_CHECK_IN: ShiftCheckInFormInput = { openingCash: "", notes: "" };
