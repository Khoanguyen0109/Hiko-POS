import { z } from "zod";
import { omitEmpty, requiredText } from "@/shared/ui/form";
import type { Supplier } from "@/types/storage";

export const supplierSchema = z.object({
  name: requiredText("Supplier name is required").refine(
    (value) => value.trim().length !== 1,
    "Supplier name must be at least 2 characters"
  ),
  code: z.string(),
  // The same pattern as in the supplier controller.
  email: z
    .string()
    .refine((value) => value.trim() === "" || /^\S+@\S+\.\S+$/.test(value.trim()), "Please enter a valid email address"),
  phone: z.string(),
  address: z.string(),
  taxId: z.string(),
  notes: z.string(),
  isActive: z.boolean(),
});

export type SupplierFormInput = z.input<typeof supplierSchema>;
export type SupplierFormValues = z.output<typeof supplierSchema>;

export const toFormValues = (supplier: Supplier | null): SupplierFormInput => ({
  name: supplier?.name ?? "",
  code: supplier?.code ?? "",
  email: supplier?.email ?? "",
  phone: supplier?.phone ?? "",
  address: supplier?.address ?? "",
  taxId: supplier?.taxId ?? "",
  notes: supplier?.notes ?? "",
  isActive: supplier?.isActive ?? true,
});

/** An update sends empty fields as "", which clears them. */
export const toPayload = (
  values: SupplierFormValues,
  mode: "create" | "edit"
): Partial<SupplierFormValues> => (mode === "create" ? omitEmpty(values) : values);
