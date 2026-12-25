import { formatDateForDisplayVietnam, getTodayDateVietnam } from "./dateUtils";
import { downloadXls } from "./downloadXls";

const IMPORT_SOURCE_LABELS = {
  supplier: "Supplier",
  from_store: "From Store",
};

const EXPORT_REASON_LABELS = {
  production: "Used",
  damaged: "Damaged",
  to_store: "To Store",
};

export const slugifyFilenamePart = (value) => {
  const slug = String(value || "store")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return slug || "store";
};

const stockStatusLabel = (item) => {
  if (item.currentStock === 0) return "Out of stock";
  if (item.currentStock <= item.minStock) return "Low stock";
  return "In stock";
};

const itemName = (record) => record.storageItemId?.name || "N/A";
const itemCode = (record) => record.storageItemId?.code || "";

export const exportStorageStockXls = ({ items, storeName }) => {
  const headers = [
    "Item",
    "Code",
    "Category",
    "Current Stock",
    "Unit",
    "Min Stock",
    "Avg Cost (VND)",
    "Last Purchase Cost (VND)",
    "Stock Value (VND)",
    "Status",
  ];
  const rows = items.map((item) => [
    item.name || "",
    item.code || "",
    item.category || "",
    item.currentStock ?? 0,
    item.unit || "",
    item.minStock ?? 0,
    item.averageCost ?? 0,
    item.lastPurchaseCost ?? 0,
    (item.currentStock ?? 0) * (item.averageCost ?? 0),
    stockStatusLabel(item),
  ]);

  downloadXls(
    `storage-stock-${slugifyFilenamePart(storeName)}-${getTodayDateVietnam()}.xls`,
    headers,
    rows,
    "Stock"
  );
};

export const exportStorageImportsXls = ({
  imports,
  storeName,
  startDate,
  endDate,
}) => {
  const headers = [
    "Import No",
    "Item",
    "Code",
    "Qty",
    "Unit",
    "Unit Cost (VND)",
    "Total (VND)",
    "Source",
    "Supplier",
    "Invoice",
    "From Store",
    "Date",
    "Status",
    "Imported By",
    "Notes",
  ];
  const rows = imports.map((record) => [
    record.importNumber || "",
    itemName(record),
    itemCode(record),
    record.quantity ?? 0,
    record.unit || "",
    record.unitCost ?? 0,
    record.totalCost ?? 0,
    IMPORT_SOURCE_LABELS[record.source] || record.source || "Supplier",
    record.supplierName || "",
    record.supplierInvoice || "",
    record.sourceStoreName || "",
    formatDateForDisplayVietnam(record.importDate),
    record.status || "",
    record.importedBy?.userName || "",
    record.notes || "",
  ]);

  const range = startDate && endDate ? `${startDate}-to-${endDate}` : getTodayDateVietnam();
  downloadXls(
    `storage-imports-${slugifyFilenamePart(storeName)}-${range}.xls`,
    headers,
    rows,
    "Imports"
  );
};

export const exportStorageExportsXls = ({
  exports,
  storeName,
  startDate,
  endDate,
}) => {
  const headers = [
    "Export No",
    "Item",
    "Code",
    "Qty",
    "Unit",
    "Reason",
    "To Store",
    "Exported By",
    "Date",
    "Status",
    "Notes",
  ];
  const rows = exports.map((record) => [
    record.exportNumber || "",
    itemName(record),
    itemCode(record),
    record.quantity ?? 0,
    record.unit || "",
    EXPORT_REASON_LABELS[record.reason] || record.reason || "",
    record.destinationStoreName || "",
    record.exportedBy?.userName || "",
    formatDateForDisplayVietnam(record.exportDate),
    record.status || "",
    record.notes || "",
  ]);

  const range = startDate && endDate ? `${startDate}-to-${endDate}` : getTodayDateVietnam();
  downloadXls(
    `storage-exports-${slugifyFilenamePart(storeName)}-${range}.xls`,
    headers,
    rows,
    "Exports"
  );
};
