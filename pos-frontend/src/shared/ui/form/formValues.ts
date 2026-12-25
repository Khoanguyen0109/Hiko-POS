import { z } from "zod";

/** Form value of a number input whose text is not a number. */
export const NOT_A_NUMBER = "NaN";

const parseNumber = (value: string, context: z.RefinementCtx): number | null => {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  if (Number.isFinite(parsed)) return parsed;
  context.addIssue({ code: "custom", message: "Enter a valid number" });
  return z.NEVER;
};

/** Text that is not blank. It is not trimmed; do that in `toPayload` where the endpoint needs it. */
export const requiredText = (message: string): z.ZodString =>
  z.string().refine((value) => value.trim() !== "", message);

/** The number typed into a `NumberField`. Add limits with `.pipe(z.number().min(0, "..."))`. */
export const requiredNumber = (message: string): z.ZodType<number, string> =>
  z.string().transform((value, context) => {
    const parsed = parseNumber(value, context);
    if (parsed !== null) return parsed;
    context.addIssue({ code: "custom", message });
    return z.NEVER;
  });

/**
 * Like `requiredNumber`, but an empty field is `null`, never 0.
 * Add limits with `.pipe(z.number().min(0, "...").nullable())`.
 */
export const optionalNumber = (): z.ZodType<number | null, string> =>
  z.string().transform(parseNumber);

/** Drops the fields that are "", null or undefined, for the payload of a create request. */
export const omitEmpty = <Values extends object>(values: Values): Partial<Values> =>
  // Object.fromEntries loses the key types; only entries of `values` are left.
  Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== "" && value !== null && value !== undefined)
  ) as Partial<Values>;
