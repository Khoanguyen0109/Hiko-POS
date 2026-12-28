/** Unit an item is stocked in. Keep in step with `pos-backend/models/storageItemModel.ts`. */
export const STORAGE_UNIT = {
  KG: "kg",
  G: "g",
  LITER: "liter",
  ML: "ml",
  PIECE: "piece",
  PACK: "pack",
  BOX: "box",
  BAG: "bag",
} as const;

export type StorageUnit = (typeof STORAGE_UNIT)[keyof typeof STORAGE_UNIT];

export const STORAGE_UNIT_LABEL: Record<StorageUnit, string> = {
  [STORAGE_UNIT.KG]: "kg",
  [STORAGE_UNIT.G]: "g",
  [STORAGE_UNIT.LITER]: "liter",
  [STORAGE_UNIT.ML]: "ml",
  [STORAGE_UNIT.PIECE]: "piece",
  [STORAGE_UNIT.PACK]: "pack",
  [STORAGE_UNIT.BOX]: "box",
  [STORAGE_UNIT.BAG]: "bag",
};

/**
 * Unit of what a pack, box or bag contains. The backend model also accepts "",
 * which means the item has no content unit.
 */
export const CONTENT_UNIT = {
  ML: "ml",
  LITER: "liter",
  G: "g",
  KG: "kg",
  PIECE: "piece",
} as const;

export type ContentUnit = (typeof CONTENT_UNIT)[keyof typeof CONTENT_UNIT];

export const CONTENT_UNIT_LABEL: Record<ContentUnit, string> = {
  [CONTENT_UNIT.ML]: "ml",
  [CONTENT_UNIT.LITER]: "liter",
  [CONTENT_UNIT.G]: "g",
  [CONTENT_UNIT.KG]: "kg",
  [CONTENT_UNIT.PIECE]: "piece",
};

/** Keep in step with `pos-backend/models/storageImportModel.ts`. */
export const IMPORT_SOURCE = {
  SUPPLIER: "supplier",
  FROM_STORE: "from_store",
} as const;

export type ImportSource = (typeof IMPORT_SOURCE)[keyof typeof IMPORT_SOURCE];

export const IMPORT_SOURCE_LABEL: Record<ImportSource, string> = {
  [IMPORT_SOURCE.SUPPLIER]: "Supplier",
  [IMPORT_SOURCE.FROM_STORE]: "From Store",
};

/** Keep in step with `pos-backend/models/storageExportModel.ts`. */
export const EXPORT_REASON = {
  PRODUCTION: "production",
  DAMAGED: "damaged",
  TO_STORE: "to_store",
} as const;

export type ExportReason = (typeof EXPORT_REASON)[keyof typeof EXPORT_REASON];

export const EXPORT_REASON_LABEL: Record<ExportReason, string> = {
  [EXPORT_REASON.PRODUCTION]: "Used",
  [EXPORT_REASON.DAMAGED]: "Damaged",
  [EXPORT_REASON.TO_STORE]: "To Store",
};

/** Status of an import or export record; both backend models use the same values. */
export const STORAGE_RECORD_STATUS = {
  PENDING: "pending",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
} as const;

export type StorageRecordStatus =
  (typeof STORAGE_RECORD_STATUS)[keyof typeof STORAGE_RECORD_STATUS];

/** Lower case, as the storage tables show it. */
export const STORAGE_RECORD_STATUS_LABEL: Record<StorageRecordStatus, string> = {
  [STORAGE_RECORD_STATUS.PENDING]: "pending",
  [STORAGE_RECORD_STATUS.COMPLETED]: "completed",
  [STORAGE_RECORD_STATUS.CANCELLED]: "cancelled",
};
