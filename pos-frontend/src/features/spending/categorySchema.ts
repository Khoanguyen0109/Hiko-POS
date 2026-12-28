import { z } from "zod";
import { omitEmpty, requiredText } from "@/shared/ui/form";
import type { SpendingCategory } from "@/types/spending";

export const categorySchema = z.object({
  name: requiredText("Enter a category name"),
  description: z.string(),
  color: z.string(),
  isActive: z.boolean(),
});

export type CategoryFormInput = z.input<typeof categorySchema>;
export type CategoryFormValues = z.output<typeof categorySchema>;

export const toFormValues = (category: SpendingCategory | null): CategoryFormInput => ({
  name: category?.name ?? "",
  description: category?.description ?? "",
  color: category?.color || "#3B82F6",
  isActive: category?.isActive ?? true,
});

/** An update sends an empty description as "", which clears it. */
export const toPayload = (
  values: CategoryFormValues,
  mode: "create" | "edit"
): Partial<CategoryFormValues> => (mode === "create" ? omitEmpty(values) : values);
