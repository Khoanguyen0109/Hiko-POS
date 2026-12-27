import { z } from "zod";
import { requiredText } from "@/shared/ui/form";

export const NAME_MAX_LENGTH = 50;

export const toppingCategorySchema = z.object({
  name: requiredText("Enter a category name").refine(
    (value) => value.trim().length <= NAME_MAX_LENGTH,
    `Category name must be ${NAME_MAX_LENGTH} characters or fewer`
  ),
});

export type ToppingCategoryFormInput = z.input<typeof toppingCategorySchema>;
export type ToppingCategoryFormValues = z.output<typeof toppingCategorySchema>;

export const toPayload = ({ name }: ToppingCategoryFormValues): ToppingCategoryFormValues => ({ name: name.trim() });
