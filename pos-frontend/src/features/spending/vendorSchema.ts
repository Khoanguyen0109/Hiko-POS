import { z } from "zod";
import { omitEmpty, requiredText } from "@/shared/ui/form";
import type { SpendingVendor } from "@/types/spending";

export const vendorSchema = z.object({
  name: requiredText("Enter a vendor name"),
  phone: z.string(),
  isActive: z.boolean(),
});

export type VendorFormInput = z.input<typeof vendorSchema>;
export type VendorFormValues = z.output<typeof vendorSchema>;

export const toFormValues = (vendor: SpendingVendor | null): VendorFormInput => ({
  name: vendor?.name ?? "",
  phone: vendor?.phone ?? "",
  isActive: vendor?.isActive ?? true,
});

/** An update sends an empty phone as "", which clears it. */
export const toPayload = (
  values: VendorFormValues,
  mode: "create" | "edit"
): Partial<VendorFormValues> => (mode === "create" ? omitEmpty(values) : values);
