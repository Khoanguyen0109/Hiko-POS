import { z } from "zod";
import { BRAND_PRIMARY } from "@/constants/colors";
import { omitEmpty, requiredText, requiredTime } from "@/shared/ui/form";
import type { ShiftTemplate } from "@/types/schedule";

/** Not a comparison of the texts: the backend also accepts "7:00". */
const toMinutes = (time: string): number => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

export const shiftTemplateSchema = z
  .object({
    name: requiredText("Name is required"),
    shortName: requiredText("Short name is required"),
    startTime: requiredTime("Start time is required"),
    endTime: requiredTime("End time is required"),
    color: z.string(),
    description: z.string(),
  })
  .superRefine(({ startTime, endTime }, context) => {
    if (startTime && endTime && toMinutes(startTime) >= toMinutes(endTime)) {
      context.addIssue({ code: "custom", path: ["endTime"], message: "End time must be after start time" });
    }
  });

export type ShiftTemplateFormInput = z.input<typeof shiftTemplateSchema>;
export type ShiftTemplateFormValues = z.output<typeof shiftTemplateSchema>;

export const toFormValues = (template: ShiftTemplate | null): ShiftTemplateFormInput => ({
  name: template?.name ?? "",
  shortName: template?.shortName ?? "",
  startTime: template?.startTime ?? "",
  endTime: template?.endTime ?? "",
  color: template?.color || BRAND_PRIMARY,
  description: template?.description ?? "",
});

/** An update sends an empty description as "", which clears it. */
export const toPayload = (
  values: ShiftTemplateFormValues,
  mode: "create" | "edit"
): Partial<ShiftTemplateFormValues> => (mode === "create" ? omitEmpty(values) : values);
