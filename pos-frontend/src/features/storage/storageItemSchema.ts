import { z } from "zod";
import { CONTENT_UNIT, STORAGE_UNIT } from "@/constants/storage";
import type { ContentUnit, StorageUnit } from "@/constants/storage";
import { checkField, omitEmpty, optionalNumber, requiredNumber, requiredText } from "@/shared/ui/form";
import type { StorageItem } from "@/types/storage";
import { PACKAGING_UNITS } from "@/utils/recipeCost";
import { twoDecimals } from "./storageFormUtils";

// The defaults of the backend.
const DEFAULT_CATEGORY = "Ingredient";
const DEFAULT_MAX_STOCK = 1000;

const CONTENT_MESSAGE = "Enter how much content is in each box/pack/bag (e.g. 1000 ml)";

/** Whether an item is counted in packages, which need to say how much they contain. */
export const isPackagingUnit = (unit: StorageUnit): boolean =>
  (PACKAGING_UNITS as readonly StorageUnit[]).includes(unit);

/** A store in the form, with its own copy of the item if it has one. */
export interface StoreRow {
  storeId: string;
  name: string;
  code: string;
  /** Whether the item is active there now. */
  isActive: boolean;
  itemId: string | null;
}

/** What the user changed: whether the item must be active, by store id. */
export type StoreChoices = Record<string, boolean>;

export const isChosen = (row: StoreRow, choices: StoreChoices): boolean => choices[row.storeId] ?? row.isActive;

const amount = (label: string, stored?: number): z.ZodType<number | null, string> =>
  optionalNumber().pipe(
    twoDecimals(label, stored)
      .refine((value) => value >= 0, `${label} cannot be negative`)
      .nullable()
  );

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- the types below come from it
export const createStorageItemSchema = (item: StorageItem | null, rows: readonly StoreRow[]) =>
  z
    .object({
      name: requiredText("Item name is required"),
      code: requiredText("Item code is required"),
      category: z.string(),
      unit: z.enum(STORAGE_UNIT),
      description: z.string(),
      storeChoices: z.record(z.string(), z.boolean()),
      /** The content only counts for a packaging unit. */
      contentQuantity: z.string(),
      contentUnit: z.enum(CONTENT_UNIT),
      minStock: amount("Min stock", item?.minStock),
      maxStock: amount("Max stock", item?.maxStock),
      averageCost: amount("Average cost", item?.averageCost),
      lastPurchaseCost: amount("Last purchase cost", item?.lastPurchaseCost),
    })
    .superRefine((values, context) => {
      if (isPackagingUnit(values.unit)) {
        const content = twoDecimals("Content", item?.contentQuantity).refine((value) => value > 0, CONTENT_MESSAGE);
        checkField(context, "contentQuantity", requiredNumber(CONTENT_MESSAGE).pipe(content), values.contentQuantity);
      }
      if ((values.maxStock ?? DEFAULT_MAX_STOCK) < (values.minStock ?? 0)) {
        context.addIssue({
          code: "custom",
          path: ["maxStock"],
          message: "Max stock must be greater than or equal to min stock",
        });
      }
      if (rows.length > 0 && !rows.some((row) => isChosen(row, values.storeChoices))) {
        context.addIssue({ code: "custom", path: ["storeChoices"], message: "Select at least one store" });
      }
    });

type StorageItemSchema = ReturnType<typeof createStorageItemSchema>;
export type StorageItemFormInput = z.input<StorageItemSchema>;
export type StorageItemFormValues = z.output<StorageItemSchema>;

export const toFormValues = (item: StorageItem | null): StorageItemFormInput => ({
  name: item?.name ?? "",
  code: item?.code ?? "",
  category: item?.category || DEFAULT_CATEGORY,
  unit: item?.unit ?? STORAGE_UNIT.KG,
  description: item?.description ?? "",
  storeChoices: {},
  // An item without packages is stored with a content of 0.
  contentQuantity: String(item?.contentQuantity || ""),
  contentUnit: item?.contentUnit || CONTENT_UNIT.ML,
  minStock: String(item?.minStock ?? ""),
  maxStock: String(item?.maxStock ?? DEFAULT_MAX_STOCK),
  averageCost: String(item?.averageCost ?? ""),
  lastPurchaseCost: String(item?.lastPurchaseCost ?? ""),
});

interface StorageItemPayload {
  name: string;
  code: string;
  category: string;
  unit: StorageUnit;
  description: string;
  contentQuantity?: number;
  contentUnit?: ContentUnit;
  minStock: number;
  maxStock: number;
  averageCost?: number;
  lastPurchaseCost?: number;
}

/**
 * The fields of the item itself, without its stores. `item` is the item with which the form was
 * opened, or null for a new one. An update clears the description with "", gives an empty category
 * its default, and leaves out a cost that the user did not change: an import made in the meantime
 * may have changed it.
 */
export const toPayload = (values: StorageItemFormValues, item: StorageItem | null): Partial<StorageItemPayload> => {
  const { name, code, category, unit, description, contentQuantity, contentUnit } = values;
  const payload: StorageItemPayload = {
    name,
    code,
    category: category || DEFAULT_CATEGORY,
    unit,
    description,
    ...(isPackagingUnit(unit) ? { contentQuantity: Number(contentQuantity), contentUnit } : {}),
    minStock: values.minStock ?? 0,
    maxStock: values.maxStock ?? DEFAULT_MAX_STOCK,
  };
  const averageCost = values.averageCost ?? 0;
  const lastPurchaseCost = values.lastPurchaseCost ?? 0;
  if (!item) return omitEmpty({ ...payload, averageCost, lastPurchaseCost });
  return {
    ...payload,
    ...(averageCost === (item.averageCost ?? 0) ? {} : { averageCost }),
    ...(lastPurchaseCost === (item.lastPurchaseCost ?? 0) ? {} : { lastPurchaseCost }),
  };
};

/** The request for a copy of an edited item in another store. It starts without the costs of this store. */
export const toCopyPayload = (
  values: StorageItemFormValues,
  storeId: string
): Partial<StorageItemPayload> & { isActive: boolean; storeIds: string[] } => ({
  ...toPayload(values, null),
  // JSON leaves these out.
  averageCost: undefined,
  lastPurchaseCost: undefined,
  isActive: true,
  storeIds: [storeId],
});
