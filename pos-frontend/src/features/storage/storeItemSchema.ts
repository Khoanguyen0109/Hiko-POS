import { z } from "zod";
import { optionalNumber } from "@/shared/ui/form";
import type { StorageOverviewCell } from "@/types/storage";

/** An empty limit counts as 0. The backend takes any number of decimals here. */
export const storeItemSchema = z
  .object({
    minStock: optionalNumber().pipe(z.number().min(0, "Min stock must be a non-negative number").nullable()),
    maxStock: optionalNumber().pipe(z.number().min(0, "Max stock must be a non-negative number").nullable()),
    isActive: z.boolean(),
  })
  .superRefine(({ minStock, maxStock }, context) => {
    if ((maxStock ?? 0) < (minStock ?? 0)) {
      context.addIssue({
        code: "custom",
        path: ["maxStock"],
        message: "Max stock must be greater than or equal to min stock",
      });
    }
  });

export type StoreItemFormInput = z.input<typeof storeItemSchema>;
export type StoreItemFormValues = z.output<typeof storeItemSchema>;

export const toFormValues = (cell: StorageOverviewCell): StoreItemFormInput => ({
  minStock: String(cell.minStock),
  maxStock: String(cell.maxStock),
  isActive: cell.isActive,
});

export const toPayload = (
  values: StoreItemFormValues
): { minStock: number; maxStock: number; isActive: boolean } => ({
  minStock: values.minStock ?? 0,
  maxStock: values.maxStock ?? 0,
  isActive: values.isActive,
});
