import type { FieldStyles } from "@/shared/ui/form";

/** The name, texts and type of a promotion. */
export const MAIN_FIELD_STYLES: FieldStyles = { look: "inputField" };

/** The other fields, which have a white label and a flat input. */
export const PLAIN_FIELD_STYLES: FieldStyles = {
  look: "outlined",
  label: "font-medium text-content",
  requiredMark: "text-content",
  control: "px-3 bg-surface-input rounded-md placeholder-content-muted",
  error: "text-red-500",
};
