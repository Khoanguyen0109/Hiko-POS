import { z } from "zod";
import { IMPORT_SOURCE, IMPORT_SOURCE_LABEL } from "@/constants/storage";
import type { ImportSource } from "@/constants/storage";
import { checkField, omitEmpty, requiredText } from "@/shared/ui/form";
import type { StorageImport, StorageItem } from "@/types/storage";
import { findItem, getReferenceId, positiveNumber } from "./storageFormUtils";

const formatCost = (cost: number): string => cost.toLocaleString("vi-VN");

/**
 * The backend refuses a cost of at least twice the last or the average cost, which is probably a typing
 * error. `hint` names the limits, and `error` the one that `unitCost` breaks. Both can be "".
 */
export const getPriceLimit = (item: StorageItem | undefined, unitCost: number): { hint: string; error: string } => {
  const costs = [
    { name: "last purchase", cost: item?.lastPurchaseCost ?? 0 },
    { name: "average", cost: item?.averageCost ?? 0 },
  ].filter(({ cost }) => cost > 0);
  if (costs.length === 0) return { hint: "", error: "" };

  const broken = costs.find(({ cost }) => unitCost >= cost * 2);
  return {
    hint: `Blocked at or above ${costs.map(({ name, cost }) => `2× ${name} (${formatCost(cost)} VND)`).join(" or ")}.`,
    error: broken ? `Unit cost is at least double the ${broken.name} cost (${formatCost(broken.cost)} VND).` : "",
  };
};

/** `getItems` gives the newest items, because their costs can change while the form is open. */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- the types below come from it
export const createImportSchema = (getItems: () => readonly StorageItem[], record: StorageImport | null) =>
  z
    .object({
      /** Only used where the store can be chosen. */
      storeId: z.string(),
      storageItemId: requiredText("Please select a storage item"),
      source: z.enum(IMPORT_SOURCE),
      sourceStore: z.string(),
      quantity: positiveNumber("Quantity", record?.quantity),
      unitCost: z.string(),
      supplierId: z.string(),
      supplierInvoice: z.string(),
    })
    .superRefine((values, context) => {
      if (values.source === IMPORT_SOURCE.FROM_STORE) {
        checkField(context, "sourceStore", requiredText("Please select the source store"), values.sourceStore);
        return;
      }
      const item = findItem(getItems(), values.storageItemId);
      const unitCost = positiveNumber("Unit cost", record?.unitCost).superRefine((cost, costContext) => {
        const { error } = getPriceLimit(item, cost);
        if (error) costContext.addIssue({ code: "custom", message: error });
      });
      checkField(context, "unitCost", unitCost, values.unitCost);
    });

type ImportSchema = ReturnType<typeof createImportSchema>;
export type ImportFormInput = z.input<ImportSchema>;
export type ImportFormValues = z.output<ImportSchema>;

/** `storeId` is the store to start with, or "" where it cannot be chosen. */
export const toFormValues = (record: StorageImport | null, storeId: string): ImportFormInput => ({
  storeId,
  storageItemId: getReferenceId(record?.storageItemId),
  // Old records can have a source that is no longer offered.
  source: record && record.source in IMPORT_SOURCE_LABEL ? record.source : IMPORT_SOURCE.SUPPLIER,
  sourceStore: getReferenceId(record?.sourceStore),
  quantity: String(record?.quantity ?? ""),
  unitCost: String(record?.unitCost ?? ""),
  supplierId: getReferenceId(record?.supplierId),
  supplierInvoice: record?.supplierInvoice ?? "",
});

interface ImportPayload {
  storeId?: string;
  storageItemId: string;
  quantity: number;
  source: ImportSource;
  sourceStore?: string;
  unitCost?: number;
  supplierId?: string;
  supplierInvoice?: string;
}

/**
 * A transfer has no cost: the backend uses the average cost of the item. An update clears the supplier
 * and the invoice with "", and stays in the store of the record.
 */
export const toPayload = (values: ImportFormValues, mode: "create" | "edit"): Partial<ImportPayload> => {
  const { storeId, storageItemId, quantity, source, sourceStore, supplierId, supplierInvoice } = values;
  const payload: ImportPayload = {
    storageItemId,
    quantity,
    source,
    ...(source === IMPORT_SOURCE.FROM_STORE
      ? { sourceStore }
      : { unitCost: Number(values.unitCost), supplierId, supplierInvoice }),
  };
  return mode === "create" ? omitEmpty({ ...payload, storeId }) : payload;
};
