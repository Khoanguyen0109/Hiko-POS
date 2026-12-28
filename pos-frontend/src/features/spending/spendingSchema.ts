import { z } from "zod";
import { SPENDING_PAYMENT_METHOD, SPENDING_PAYMENT_STATUS } from "@/constants/spending";
import { getVietnamToday, toCalendarDay } from "@/shared/lib/date";
import { hasMoreThanTwoDecimals, omitEmpty, optionalDate, requiredNumber, requiredText } from "@/shared/ui/form";
import type { Spending } from "@/types/spending";

const spendingFields = {
  title: requiredText("Enter a title").refine(
    (value) => value.trim().length <= 200,
    "Title must be 200 characters or fewer"
  ),
  category: z.string().min(1, "Select a category"),
  vendor: z.string(),
  vendorName: z.string(),
  paymentStatus: z.enum(SPENDING_PAYMENT_STATUS),
  paymentMethod: z.enum(SPENDING_PAYMENT_METHOD),
  paymentDate: optionalDate(),
  paymentReference: z.string(),
  receiptNumber: z.string(),
  // These two have no input; an update sends them back unchanged.
  currency: z.string(),
  invoiceNumber: z.string(),
};

const amount = z
  .number()
  .refine((value) => !hasMoreThanTwoDecimals(value), "Amount can have at most 2 decimals");

/** The endpoint refuses a new expense of 0, but accepts 0 in an update. */
export const spendingSchemas = {
  create: z.object({
    ...spendingFields,
    amount: requiredNumber("Enter an amount").pipe(amount.positive("Amount must be more than 0")),
  }),
  edit: z.object({
    ...spendingFields,
    amount: requiredNumber("Enter an amount").pipe(amount.min(0, "Amount cannot be negative")),
  }),
};

export type SpendingFormInput = z.input<typeof spendingSchemas.create>;
export type SpendingFormValues = z.output<typeof spendingSchemas.create>;

/** Only a new expense starts with today: an expense without a date must keep it empty. */
export const toFormValues = (spending: Spending | null): SpendingFormInput => ({
  title: spending?.title ?? "",
  amount: spending ? String(spending.amount) : "",
  category: spending?.category?._id ?? "",
  vendor: spending?.vendor?._id ?? "",
  vendorName: spending?.vendorName ?? "",
  paymentStatus: spending?.paymentStatus ?? SPENDING_PAYMENT_STATUS.PENDING,
  paymentMethod: spending?.paymentMethod ?? SPENDING_PAYMENT_METHOD.CASH,
  paymentDate: spending ? toCalendarDay(spending.paymentDate) : getVietnamToday(),
  paymentReference: spending?.paymentReference ?? "",
  receiptNumber: spending?.receiptNumber ?? "",
  currency: spending?.currency ?? "VND",
  invoiceNumber: spending?.invoiceNumber ?? "",
});

interface SpendingPayload extends Omit<SpendingFormValues, "vendor" | "paymentDate"> {
  vendor: string | null;
  paymentDate: string | null;
}

/** An update clears the vendor and the date with null, because "" is no valid id, and text with "". */
export const toPayload = (values: SpendingFormValues, mode: "create" | "edit"): Partial<SpendingPayload> => {
  const payload = {
    ...values,
    vendor: values.vendor || null,
    // A date without a time is midnight UTC, which is how payment dates are stored.
    paymentDate: values.paymentDate ? new Date(values.paymentDate).toISOString() : null,
  };
  return mode === "create" ? omitEmpty(payload) : payload;
};
