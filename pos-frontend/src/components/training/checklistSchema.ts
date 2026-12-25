import { z } from "zod";
import { requiredText } from "@/shared/ui/form";
import type { TrainingChecklist, TrainingChecklists, TrainingChecklistType } from "@/types/training";

/** In the order in which they are shown and saved. */
export const CHECKLIST_TYPES: readonly TrainingChecklistType[] = ["self", "day"];

/** Limits of the backend, which trims the text first. */
const MAX_TITLE_LENGTH = 200;
const MAX_DETAIL_LENGTH = 2000;
const MAX_SUB_ITEMS = 50;
const MAX_ITEMS = 500;

const maxText = (text: z.ZodString, max: number, name: string): z.ZodString =>
  text.refine((value) => value.trim().length <= max, `${name} must be at most ${max} characters`);

const entrySchema = z.object({
  /** Missing until the item was saved. Members' progress belongs to it. */
  _id: z.string().optional(),
  title: maxText(requiredText("Title is required"), MAX_TITLE_LENGTH, "Title"),
  detail: maxText(z.string(), MAX_DETAIL_LENGTH, "Detail"),
});

const itemSchema = entrySchema.extend({
  /** Null in the self-learning list. */
  dayNumber: z.number().nullable(),
  subItems: z.array(entrySchema).max(MAX_SUB_ITEMS, `An item can have at most ${MAX_SUB_ITEMS} sub-items`),
});

const itemsSchema = z.array(itemSchema).max(MAX_ITEMS, `A checklist can have at most ${MAX_ITEMS} items`);

export const checklistSchema = z.object({ self: itemsSchema, day: itemsSchema });

export type ChecklistFormInput = z.input<typeof checklistSchema>;
export type ChecklistFormValues = z.output<typeof checklistSchema>;
export type ChecklistItemInput = ChecklistFormInput["self"][number];
type ChecklistEntryInput = ChecklistItemInput["subItems"][number];

export const EMPTY_SUB_ITEM: ChecklistEntryInput = { title: "", detail: "" };

export const createEmptyItem = (dayNumber: number | null): ChecklistItemInput => ({
  title: "",
  detail: "",
  dayNumber,
  subItems: [],
});

interface Sortable {
  sortOrder?: number;
  dayNumber?: number | null;
}

const compareEntries = (first: Sortable, second: Sortable): number =>
  (first.dayNumber ?? 0) - (second.dayNumber ?? 0) || (first.sortOrder ?? 0) - (second.sortOrder ?? 0);

export const toFormItems = (checklist: TrainingChecklist | null | undefined): ChecklistItemInput[] =>
  [...(checklist?.items ?? [])].sort(compareEntries).map((item) => ({
    _id: item._id,
    title: item.title,
    detail: item.detail ?? "",
    dayNumber: item.dayNumber ?? null,
    subItems: [...(item.subItems ?? [])]
      .sort(compareEntries)
      .map(({ _id, title, detail }) => ({ _id, title, detail: detail ?? "" })),
  }));

export const toFormValues = (checklists: TrainingChecklists): ChecklistFormInput => ({
  self: toFormItems(checklists.self),
  day: toFormItems(checklists.day),
});

interface EntryPayload {
  _id?: string;
  title: string;
  detail: string;
}

interface ItemPayload extends EntryPayload {
  dayNumber?: number | null;
  subItems: EntryPayload[];
}

const toEntryPayload = ({ _id, title, detail }: ChecklistEntryInput): EntryPayload => ({
  ...(_id && { _id }),
  title: title.trim(),
  detail: detail.trim(),
});

/** The complete list: the endpoint removes every item that is not in it. */
export const toPayloadItems = (items: readonly ChecklistItemInput[], type: TrainingChecklistType): ItemPayload[] => {
  // A new item can stand after those of a later day.
  const ordered = type === "day" ? [...items].sort((a, b) => (a.dayNumber ?? 0) - (b.dayNumber ?? 0)) : items;
  return ordered.map((item) => ({
    ...toEntryPayload(item),
    ...(type === "day" && { dayNumber: item.dayNumber }),
    subItems: item.subItems.map(toEntryPayload),
  }));
};

/** Whether saving would change anything; spaces around a text do not count. */
export const isChecklistChanged = (
  items: readonly ChecklistItemInput[],
  savedItems: readonly ChecklistItemInput[],
  type: TrainingChecklistType
): boolean => JSON.stringify(toPayloadItems(items, type)) !== JSON.stringify(toPayloadItems(savedItems, type));

const collectIds = (items: readonly ChecklistItemInput[]): string[] =>
  items.flatMap((item) => [item, ...item.subItems]).flatMap(({ _id }) => _id ?? []);

/** Counts the saved items and sub-items that are gone. */
export const countRemovedItems = (
  items: readonly ChecklistItemInput[],
  savedItems: readonly ChecklistItemInput[]
): number => {
  const keptIds = new Set(collectIds(items));
  return collectIds(savedItems).filter((id) => !keptIds.has(id)).length;
};

export const hasEmptyTitle = (items: readonly ChecklistItemInput[]): boolean =>
  items.flatMap((item) => [item, ...item.subItems]).some(({ title }) => !title.trim());
