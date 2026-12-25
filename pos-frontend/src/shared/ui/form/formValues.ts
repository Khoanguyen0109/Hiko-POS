import { z } from "zod";

/** Form value of a number, date or time input whose text is incomplete or invalid. */
export const INVALID_INPUT = "invalid";

/**
 * Reports an error, and gives NaN as the number. `continue` lets the rules of the whole form run
 * too, so that all errors show at once. There `<`, `<=`, `>`, `>=` and `===` are false for NaN, but
 * `!==` and `!value` are true: rules that use those need a `Number.isNaN` guard.
 */
const failNumber = (message: string, context: z.RefinementCtx): number => {
  context.addIssue({ code: "custom", message, continue: true });
  return NaN;
};

const parseNumber = (value: string, context: z.RefinementCtx): number | null => {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : failNumber("Enter a valid number", context);
};

/** Text that is not blank. It is not trimmed; do that in `toPayload` where the endpoint needs it. */
export const requiredText = (message: string): z.ZodString =>
  z.string().refine((value) => value.trim() !== "", message);

/** The number typed into a `NumberField`. Add limits with `.pipe(z.number().min(0, "..."))`. */
export const requiredNumber = (message: string): z.ZodType<number, string> =>
  z.string().transform((value, context) => parseNumber(value, context) ?? failNumber(message, context));

/**
 * Like `requiredNumber`, but an empty field is `null`, never 0.
 * Add limits with `.pipe(z.number().min(0, "...").nullable())`.
 */
export const optionalNumber = (): z.ZodType<number | null, string> =>
  z.string().transform(parseNumber);

/**
 * Gives "" for a missing or incomplete value, so a rule about several fields can skip it with
 * `if (start && end && end < start)`.
 */
const pickedValue = (invalidMessage: string, requiredMessage?: string): z.ZodType<string, string> =>
  z.string().transform((value, context) => {
    if (value !== "" && value !== INVALID_INPUT) return value;
    const message = value === "" ? requiredMessage : invalidMessage;
    if (message) context.addIssue({ code: "custom", message, continue: true });
    return "";
  });

/** The day in a `DateField`, or "" when it is empty. */
export const optionalDate = (): z.ZodType<string, string> => pickedValue("Enter a valid date");

export const requiredDate = (message: string): z.ZodType<string, string> =>
  pickedValue("Enter a valid date", message);

/** The time in a `TimeField`, or "" when it is empty. */
export const optionalTime = (): z.ZodType<string, string> => pickedValue("Enter a valid time");

export const requiredTime = (message: string): z.ZodType<string, string> =>
  pickedValue("Enter a valid time", message);

const isAbsoluteUrl = (value: string): boolean => {
  try {
    return Boolean(new URL(value));
  } catch {
    return false;
  }
};

/** An address that is complete, as an input of type `url` asks for, or empty. It is not trimmed. */
export const optionalUrl = (): z.ZodString =>
  z.string().refine((value) => value.trim() === "" || isAbsoluteUrl(value.trim()), "Enter a valid URL");

/** Like `optionalUrl`, but it also takes the path of an image of this app, such as `/bank-qr.png`. */
export const optionalImageUrl = (): z.ZodString =>
  z
    .string()
    .refine(
      (value) => value.trim() === "" || value.trim().startsWith("/") || isAbsoluteUrl(value.trim()),
      "Enter a valid URL"
    );

/**
 * Checks one value of a form in a `superRefine`, for a field that only counts while another value
 * is chosen. Give that field a plain `z.string()`, so that what was typed is not checked while hidden.
 * A field inside a list or an object needs its whole path, such as `["sizes", 0, "price"]`.
 */
export const checkField = (
  context: z.RefinementCtx,
  path: string | (string | number)[],
  schema: z.ZodType,
  value: unknown
): void => {
  for (const { message } of schema.safeParse(value).error?.issues ?? []) {
    context.addIssue({ code: "custom", path: [path].flat(), message });
  }
};

/** For money. It allows for rounding: 1.1 * 100 is not exactly 110. */
export const hasMoreThanTwoDecimals = (value: number): boolean =>
  Math.abs(value * 100 - Math.round(value * 100)) > 1e-4;

/** Drops the fields that are "", null or undefined, for the payload of a create request. */
export const omitEmpty = <Values extends object>(values: Values): Partial<Values> =>
  // Object.fromEntries loses the key types; only entries of `values` are left.
  Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== "" && value !== null && value !== undefined)
  ) as Partial<Values>;
