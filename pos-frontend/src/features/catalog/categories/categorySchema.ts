import { z } from "zod";
import { BRAND_PRIMARY } from "@/constants/colors";
import { omitEmpty, requiredText } from "@/shared/ui/form";
import type { Category } from "@/types/category";

export const COLOR_OPTIONS = [
  { name: "Red", value: "#b73e3e" },
  { name: "Purple", value: "#5b45b0" },
  { name: "Magenta", value: "#7f167f" },
  { name: "Brown", value: "#735f32" },
  { name: "Navy", value: "#1d2569" },
  { name: "Green", value: "#285430" },
  { name: "Yellow", value: BRAND_PRIMARY },
  { name: "Blue", value: "#025cca" },
  { name: "Crimson", value: "#be3e3f" },
  { name: "Lime", value: "#02ca3a" },
];

export const NAME_MAX_LENGTH = 50;
export const DESCRIPTION_MAX_LENGTH = 200;

export const categorySchema = z.object({
  name: requiredText("Category name is required")
    // A blank name already has the error above.
    .refine((value) => value.trim().length !== 1, "Category name must be at least 2 characters")
    .refine(
      (value) => value.trim().length <= NAME_MAX_LENGTH,
      `Category name must be ${NAME_MAX_LENGTH} characters or fewer`
    ),
  description: z
    .string()
    .refine(
      (value) => value.trim().length <= DESCRIPTION_MAX_LENGTH,
      `Description must be ${DESCRIPTION_MAX_LENGTH} characters or fewer`
    ),
  color: z.string(),
  isActive: z.boolean(),
});

export type CategoryFormInput = z.input<typeof categorySchema>;
export type CategoryFormValues = z.output<typeof categorySchema>;

export const toFormValues = (category: Category | null): CategoryFormInput => ({
  name: category?.name ?? "",
  description: category?.description ?? "",
  color: category?.color || COLOR_OPTIONS[0].value,
  isActive: category?.isActive ?? true,
});

/** An update sends an empty description as "", which clears it. */
export const toPayload = (values: CategoryFormValues, mode: "create" | "edit"): Partial<CategoryFormValues> => {
  const payload = { ...values, name: values.name.trim(), description: values.description.trim() };
  return mode === "create" ? omitEmpty(payload) : payload;
};
