import { z } from "zod";
import { EXPORT_REASON, EXPORT_REASON_LABEL } from "@/constants/storage";
import type { ExportReason } from "@/constants/storage";
import { calendarDayToInstant, toCalendarDay } from "@/shared/lib/date";
import { checkField, omitEmpty, requiredDate, requiredText } from "@/shared/ui/form";
import type { StorageExport, StorageItem } from "@/types/storage";
import { findItem, getReferenceId, positiveNumber } from "./storageFormUtils";

/**
 * The stock that an export can take. A completed export has already taken its quantity, so that much of
 * the same item is available again when it is edited.
 */
export const getAvailableStock = (item: StorageItem, record: StorageExport | null): number => {
  const isTaken = record?.status === "completed" && getReferenceId(record.storageItemId) === item._id;
  return item.currentStock + (isTaken ? record.quantity : 0);
};

/** The error for a quantity above the available stock, or "". The backend checks an unknown item. */
export const getStockError = (item: StorageItem | undefined, record: StorageExport | null, quantity: number): string => {
  if (!item) return "";
  const available = getAvailableStock(item, record);
  return quantity > available ? `Insufficient stock. Available: ${available} ${item.unit}` : "";
};

/** `getItems` gives the newest items, because their stock can change while the form is open. */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- the types below come from it
export const createExportSchema = (getItems: () => readonly StorageItem[], record: StorageExport | null) =>
  z
    .object({
      /** Only used where the store can be chosen. */
      storeId: z.string(),
      storageItemId: requiredText("Please select a storage item"),
      quantity: z.string(),
      /** Only when editing: the backend sets the date of a new export. */
      exportDate: record ? requiredDate("Please choose the export date") : z.string(),
      reason: z.enum(EXPORT_REASON),
      destinationStore: z.string(),
    })
    .superRefine((values, context) => {
      const item = findItem(getItems(), values.storageItemId);
      const quantity = positiveNumber("Quantity", record?.quantity).superRefine((value, quantityContext) => {
        const message = getStockError(item, record, value);
        if (message) quantityContext.addIssue({ code: "custom", message });
      });
      checkField(context, "quantity", quantity, values.quantity);
      if (values.reason === EXPORT_REASON.TO_STORE) {
        checkField(context, "destinationStore", requiredText("Please select the destination store"), values.destinationStore);
      }
    });

type ExportSchema = ReturnType<typeof createExportSchema>;
export type ExportFormInput = z.input<ExportSchema>;
export type ExportFormValues = z.output<ExportSchema>;

/** `storeId` is the store to start with, or "" where it cannot be chosen. */
export const toFormValues = (record: StorageExport | null, storeId: string): ExportFormInput => ({
  storeId,
  storageItemId: getReferenceId(record?.storageItemId),
  quantity: String(record?.quantity ?? ""),
  exportDate: toCalendarDay(record?.exportDate),
  // Old records can have a reason that is no longer offered.
  reason: record && record.reason in EXPORT_REASON_LABEL ? record.reason : EXPORT_REASON.PRODUCTION,
  destinationStore: getReferenceId(record?.destinationStore),
});

interface ExportPayload {
  storeId?: string;
  storageItemId: string;
  quantity: number;
  reason: ExportReason;
  destinationStore?: string;
  exportDate?: string;
}

/** An update stays in the store of the record. */
export const toPayload = (values: ExportFormValues, mode: "create" | "edit"): Partial<ExportPayload> => {
  const { storeId, storageItemId, reason, destinationStore, exportDate } = values;
  const payload: ExportPayload = {
    storageItemId,
    quantity: Number(values.quantity),
    reason,
    ...(reason === EXPORT_REASON.TO_STORE ? { destinationStore } : {}),
  };
  return mode === "create"
    ? omitEmpty({ ...payload, storeId })
    : { ...payload, exportDate: calendarDayToInstant(exportDate) };
};
