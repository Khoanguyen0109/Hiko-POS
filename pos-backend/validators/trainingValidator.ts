import createHttpError from "http-errors";
import { z } from "zod";
import type { TrainingChecklistType } from "../models/trainingChecklistModel.js";
import type { ChecklistItemInput } from "../services/trainingService.js";
import { isValidDateString } from "../utils/trainingSchedule.js";

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

const checklistSubItemSchema = z.object({
  _id: z.string().nullish(),
  title: z
    .string({ error: "Title is required" })
    .trim()
    .min(1, "Title is required")
    .max(200, "Title must not exceed 200 characters"),
  detail: z
    .string()
    .trim()
    .max(2000, "Detail must not exceed 2000 characters")
    .nullish()
    .transform((value) => value ?? ""),
});

const checklistItemSchema = checklistSubItemSchema.extend({
  dayNumber: z.unknown().optional(),
  subItems: z.array(checklistSubItemSchema).max(50, "Too many sub-items").optional(),
});

const checklistBodySchema = z.object({
  items: z.array(checklistItemSchema, { error: "items must be an array" }).max(500, "Too many items"),
});

const dayNumberSchema = z
  .number({ error: "Day number is required for day items" })
  .int("Day number must be a whole number")
  .min(1, "Day number must be at least 1");

const assignmentBodySchema = z.object({
  startDate: z
    .string({ error: "startDate must be YYYY-MM-DD or null" })
    .refine(isValidDateString, "startDate must be a valid YYYY-MM-DD date")
    .nullable(),
  buddyIds: z
    .array(z.string().regex(OBJECT_ID_PATTERN, "Invalid buddy id"), { error: "buddyIds must be an array" })
    .max(50, "Too many buddies"),
});

const toggleBodySchema = z.object({
  checked: z.boolean({ error: "checked must be true or false" }),
});

function parseWithSchema<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data ?? {});
  if (!result.success) {
    const messages = result.error.issues.map((issue) => issue.message).join(", ");
    throw createHttpError(400, messages);
  }
  return result.data;
}

export function isObjectIdString(value: unknown): value is string {
  return typeof value === "string" && OBJECT_ID_PATTERN.test(value);
}

export function parseObjectIdParam(value: unknown, label: string): string {
  if (!isObjectIdString(value)) {
    throw createHttpError(400, `Invalid ${label}`);
  }
  return value;
}

export function parseChecklistType(value: unknown): TrainingChecklistType {
  if (value !== "day" && value !== "self") {
    throw createHttpError(400, "Checklist type must be 'day' or 'self'");
  }
  return value;
}

export function parseChecklistItems(type: TrainingChecklistType, body: unknown): ChecklistItemInput[] {
  const { items } = parseWithSchema(checklistBodySchema, body);
  return items.map((item, index) => {
    let dayNumber: number | null = null;
    if (type === "day") {
      const parsedDay = dayNumberSchema.safeParse(item.dayNumber);
      if (!parsedDay.success) {
        const message = parsedDay.error.issues.map((issue) => issue.message).join(", ");
        throw createHttpError(400, `Item ${index + 1}: ${message}`);
      }
      dayNumber = parsedDay.data;
    }
    return {
      _id: item._id ?? null,
      title: item.title,
      detail: item.detail,
      dayNumber,
      subItems: (item.subItems ?? []).map((subItem) => ({
        _id: subItem._id ?? null,
        title: subItem.title,
        detail: subItem.detail,
      })),
    };
  });
}

export function parseAssignmentBody(body: unknown): { startDate: string | null; buddyIds: string[] } {
  return parseWithSchema(assignmentBodySchema, body);
}

export function parseToggleBody(body: unknown): { checked: boolean } {
  return parseWithSchema(toggleBodySchema, body);
}
