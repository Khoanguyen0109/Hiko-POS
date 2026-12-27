import { z } from "zod";
import { requiredText } from "@/shared/ui/form";

/** The title of a folder or document. */
export const nodeTitleSchema = z.object({
  title: requiredText("Title is required").refine(
    (value) => value.trim().length <= 200,
    "Title must be 200 characters or fewer"
  ),
});

export type NodeTitleFormInput = z.input<typeof nodeTitleSchema>;
export type NodeTitleFormValues = z.output<typeof nodeTitleSchema>;
