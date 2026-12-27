import { z } from "zod";
import { requiredNumber } from "@/shared/ui/form";

/** The smallest amount that a count can have. */
export const CASH_STEP = 1000;

/**
 * Counted money in VND, where 0 is a valid count. In a number input "150.000" means 150, so the
 * step also catches a typed thousands separator.
 */
export const cashAmount = (requiredMessage: string): z.ZodType<number, string> =>
  requiredNumber(requiredMessage).pipe(
    z
      .number()
      .min(0, "Amount cannot be negative")
      .refine((value) => value % CASH_STEP === 0, "Enter a multiple of 1000, without separators")
  );
