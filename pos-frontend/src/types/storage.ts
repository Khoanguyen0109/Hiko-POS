import type { ContentUnit, ExportReason, ImportSource, StorageRecordStatus, StorageUnit } from "@/constants/storage";

/** Supplier of one store, as returned by `GET /api/storage/supplier`. */
export interface Supplier {
  _id: string;
  name: string;
  code?: string;
  email?: string;
  phone?: string;
  address?: string;
  taxId?: string;
  notes?: string;
  isActive: boolean;
}

/** Item in the storage of one store, as returned by `GET /api/storage/item`. */
export interface StorageItem {
  _id: string;
  name: string;
  code: string;
  description?: string;
  category?: string;
  unit: StorageUnit;
  /** What one pack, box or bag contains; 0 and "" for other units. */
  contentQuantity?: number;
  contentUnit?: ContentUnit | "";
  currentStock: number;
  minStock: number;
  maxStock: number;
  /** Cost of one unit, weighted over the imports, so it can have many decimals. */
  averageCost: number;
  lastPurchaseCost: number;
  isActive: boolean;
}

/** An id, or the document when the endpoint populates it. */
export type StorageReference = string | { _id: string; name?: string } | null;

interface StorageRecord {
  _id: string;
  storageItemId: StorageReference;
  quantity: number;
  unit: string;
  status: StorageRecordStatus;
}

export interface StorageImport extends StorageRecord {
  unitCost: number;
  totalCost: number;
  source: ImportSource;
  sourceStore?: StorageReference;
  supplierId?: StorageReference;
  supplierInvoice?: string;
  importDate: string;
}

export interface StorageExport extends StorageRecord {
  reason: ExportReason;
  destinationStore?: StorageReference;
  exportDate: string;
}

/** An item, populated, as `GET /api/storage/import` and `/export` send it in a list. */
export interface StorageItemRef {
  _id: string;
  name?: string;
}

/** The person behind an import or export; one of these fields is set. */
export interface StorageActor {
  userName?: string;
  userId?: { name?: string };
}

/** One row of `GET /api/storage/import`, with the fields the list displays. */
export interface StorageImportListItem extends StorageImport {
  storageItemId: StorageItemRef | null;
  sourceStoreName?: string;
  supplierName?: string;
  importedBy?: StorageActor;
}

/** One row of `GET /api/storage/export`, with the fields the list displays. */
export interface StorageExportListItem extends StorageExport {
  storageItemId: StorageItemRef | null;
  destinationStoreName?: string;
  exportedBy?: StorageActor;
}

/** Copy of an item in one store, as returned by `GET /api/storage/item/by-code/:code/stores`. */
export interface StorageItemCopy {
  storeId: string;
  store: { _id: string; name: string; code?: string };
  /** False when the store does not have the item; `itemId` is null then. */
  exists: boolean;
  isActive: boolean;
  itemId: string | null;
}

/** Store in `GET /api/storage/overview`. */
export interface StorageOverviewStore {
  _id: string;
  name: string;
  code?: string;
}

/** The copy of an item in one store of the overview. */
export interface StorageOverviewCell {
  itemId: string;
  currentStock: number;
  minStock: number;
  maxStock: number;
  unit?: string;
  isActive: boolean;
}

/** One item of the overview, for all stores. Its limits are those of one of the copies. */
export interface StorageOverviewRow {
  name: string;
  code: string;
  category?: string;
  unit: StorageUnit;
  description?: string;
  contentQuantity?: number;
  contentUnit?: ContentUnit | "";
  minStock?: number;
  maxStock?: number;
}

/** The store with the lowest or highest stock of an item, in the overview. */
export interface StorageOverviewExtreme {
  stock: number;
  storeId?: string;
  storeCode?: string;
  storeName?: string;
}

/** One item of the overview, with its stock at every store, from `GET /api/storage/overview`. */
export interface StorageOverviewItem extends StorageOverviewRow {
  totalStock: number;
  /** Stores where the item is active and out of stock or low. */
  lowStoreCount: number;
  /** Highest stock minus lowest stock, across stores. */
  gap: number;
  lowest?: StorageOverviewExtreme;
  highest?: StorageOverviewExtreme;
  /** Keyed by store id; a store without a copy of the item is missing. */
  stores: Record<string, StorageOverviewCell & { isOutOfStock?: boolean; isLowStock?: boolean }>;
}

/** Body of `GET /api/storage/overview`. */
export interface StorageOverview {
  stores: StorageOverviewStore[];
  items: StorageOverviewItem[];
}

/** One import or export counted as a store-to-store movement, from `GET /api/storage/transfer-mismatches`. */
export interface StorageMovementRow {
  id: string;
  itemName: string;
  itemCode: string;
  quantity: number;
  unit: string;
  sourceStoreName?: string;
  destinationStoreName?: string;
  date: string;
  number: string;
  /** Only on an export not yet received. */
  ageHours?: number;
}

/** An export matched with the import that received it. */
export interface StorageMatchedTransfer {
  export: StorageMovementRow;
  import: StorageMovementRow;
}

/** Body of `GET /api/storage/transfer-mismatches`. */
export interface StorageTransferMismatches {
  notReceived: StorageMovementRow[];
  importWithoutExport: StorageMovementRow[];
  quantityDiffers: StorageMatchedTransfer[];
  matched: StorageMatchedTransfer[];
}
