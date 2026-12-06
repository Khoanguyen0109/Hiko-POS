import { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { useSelector } from "react-redux";
import { MdInventory, MdWarning, MdInput, MdOutput, MdStore } from "react-icons/md";
import { useV2Ui } from "../hooks/useV2Ui";
import { enqueueSnackbar } from "notistack";
import {
  useCreateStorageItemMutation,
  useGetStorageOverviewQuery,
  useGetTransferMismatchesQuery,
  usePatchStorageOverviewItemMutation,
} from "../redux/api/endpoints";
import { getLocalDateString } from "../utils/dateUtils";
import FeaturePageHeader from "../components/shared/FeaturePageHeader";
import FullScreenLoader from "../components/shared/FullScreenLoader";
import ErrorBanner from "../components/shared/ErrorBanner";
import EmptyState from "../components/shared/EmptyState";
import BottomSheet from "../components/shared/BottomSheet";
import ImportModal from "../components/storage/ImportModal";
import ExportModal from "../components/storage/ExportModal";

const thClass = "px-4 py-3 text-left text-xs font-medium text-[#ababab] uppercase tracking-wider";
const tdClass = "px-4 py-3 text-sm text-[#f5f5f5] whitespace-nowrap";

function errorText(error, fallback) {
  if (typeof error?.data === "string" && error.data) return error.data;
  return fallback;
}

function formatQty(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return number.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
}

function formatWhen(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN");
}

function formatAge(hours) {
  const whole = Number(hours) || 0;
  if (whole < 1) return "Under 1 hour";
  if (whole < 24) return whole === 1 ? "1 hour" : `${whole} hours`;
  const days = Math.floor(whole / 24);
  return days === 1 ? "1 day" : `${days} days`;
}

function extremeLabel(extreme, unit) {
  if (!extreme) return "—";
  const store = extreme.storeCode || extreme.storeName || "Store";
  return `${formatQty(extreme.stock)} ${unit} · ${store}`;
}

function defaultFromDate() {
  return getLocalDateString(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000));
}

function cellClass(cell) {
  if (!cell) return "text-[#666]";
  if (!cell.isActive) return "text-[#8a8a8a]";
  if (cell.isOutOfStock) return "bg-red-500/25 text-red-200";
  if (cell.isLowStock) return "bg-amber-500/25 text-amber-100";
  return "text-[#f5f5f5]";
}

function lowCountForStore(items, storeId) {
  return items.filter((row) => {
    const cell = row.stores?.[storeId];
    return cell?.isActive && (cell.isOutOfStock || cell.isLowStock);
  }).length;
}

const ItemConfigSheet = ({ selection, onClose }) => {
  const cell = selection?.cell ?? null;
  const row = selection?.row ?? null;
  const store = selection?.store ?? null;
  const [minStock, setMinStock] = useState(0);
  const [maxStock, setMaxStock] = useState(1000);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [patchItem] = usePatchStorageOverviewItemMutation();
  const [createItem] = useCreateStorageItemMutation();

  useEffect(() => {
    setMinStock(cell?.minStock ?? row?.minStock ?? 0);
    setMaxStock(cell?.maxStock ?? row?.maxStock ?? 1000);
    setIsActive(cell?.isActive ?? true);
  }, [cell, row]);

  const saveEdit = async () => {
    const nextMin = Number(minStock);
    const nextMax = Number(maxStock);
    if (!Number.isFinite(nextMin) || nextMin < 0) {
      enqueueSnackbar("Min stock must be a non-negative number", { variant: "error" });
      return;
    }
    if (!Number.isFinite(nextMax) || nextMax < nextMin) {
      enqueueSnackbar("Max stock must be greater than or equal to min stock", { variant: "error" });
      return;
    }
    setSaving(true);
    try {
      await patchItem({
        id: cell.itemId,
        minStock: nextMin,
        maxStock: nextMax,
        isActive,
      }).unwrap();
      enqueueSnackbar("Item updated for this store", { variant: "success" });
      onClose();
    } catch (err) {
      enqueueSnackbar(errorText(err, "Failed to update item"), { variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  const addToStore = async () => {
    setSaving(true);
    try {
      await createItem({
        name: row.name,
        code: row.code,
        category: row.category || "Ingredient",
        unit: row.unit,
        description: row.description || undefined,
        ...(row.contentQuantity > 0 && row.contentUnit
          ? { contentQuantity: row.contentQuantity, contentUnit: row.contentUnit }
          : {}),
        minStock: row.minStock ?? 0,
        maxStock: row.maxStock ?? 1000,
        storeIds: [store._id],
      }).unwrap();
      enqueueSnackbar(`${row.name} added to ${store.name}`, { variant: "success" });
      onClose();
    } catch (err) {
      enqueueSnackbar(errorText(err, "Failed to add item to this store"), { variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      isOpen={Boolean(selection)}
      onClose={onClose}
      title={cell ? `Edit ${row?.name || "item"}` : `Add ${row?.name || "item"}`}
      size="md"
    >
      {selection ? (
        <div className="space-y-4 p-6">
          <p className="text-sm text-[#ababab]">
            {store?.name}
            {store?.code ? ` (${store.code})` : ""} · {row?.code} · {row?.unit}
          </p>
          {cell ? (
            <>
              <p className="text-sm text-[#f5f5f5]">
                On hand: {formatQty(cell.currentStock)} {cell.unit || row?.unit}
              </p>
              <label className="block text-sm text-[#ababab]">
                Min stock
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={minStock}
                  onChange={(event) => setMinStock(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#343434] bg-[#1f1f1f] px-3 py-2 text-[#f5f5f5] focus:border-brand focus:outline-none"
                />
              </label>
              <label className="block text-sm text-[#ababab]">
                Max stock
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={maxStock}
                  onChange={(event) => setMaxStock(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#343434] bg-[#1f1f1f] px-3 py-2 text-[#f5f5f5] focus:border-brand focus:outline-none"
                />
              </label>
              <label className="flex items-center gap-2 text-sm text-[#f5f5f5]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(event) => setIsActive(event.target.checked)}
                />
                Active at this store
              </label>
              <button
                type="button"
                onClick={saveEdit}
                disabled={saving}
                className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-[#f5f5f5] disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-[#ababab]">
                This store has no copy of this item. Adding it starts stock at 0 and copies the name, code, and unit.
              </p>
              <button
                type="button"
                onClick={addToStore}
                disabled={saving}
                className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-[#f5f5f5] disabled:opacity-50"
              >
                {saving ? "Adding..." : "Add to this store"}
              </button>
            </>
          )}
        </div>
      ) : null}
    </BottomSheet>
  );
};

ItemConfigSheet.propTypes = {
  selection: PropTypes.shape({
    row: PropTypes.object,
    store: PropTypes.object,
    cell: PropTypes.object,
  }),
  onClose: PropTypes.func.isRequired,
};

function MovementRow({ row, extra }) {
  return (
    <tr className="bg-[#1f1f1f]">
      <td className={tdClass}>{row.itemName}</td>
      <td className={tdClass}>{row.itemCode}</td>
      <td className={tdClass}>{formatQty(row.quantity)} {row.unit}</td>
      <td className={tdClass}>{row.sourceStoreName}</td>
      <td className={tdClass}>{row.destinationStoreName}</td>
      <td className={tdClass}>{formatWhen(row.date)}</td>
      <td className={tdClass}>{row.number}</td>
      <td className={tdClass}>{extra}</td>
    </tr>
  );
}

MovementRow.propTypes = {
  row: PropTypes.object.isRequired,
  extra: PropTypes.node,
};

function MovementTable({ rows, extraHeader, renderExtra }) {
  if (!rows?.length) {
    return <p className="text-sm text-[#ababab]">None in this date range.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-[#343434]">
      <table className="w-full min-w-[880px]">
        <thead className="bg-[#262626]">
          <tr>
            <th className={thClass}>Item</th>
            <th className={thClass}>Code</th>
            <th className={thClass}>Qty</th>
            <th className={thClass}>From</th>
            <th className={thClass}>To</th>
            <th className={thClass}>When</th>
            <th className={thClass}>Record</th>
            <th className={thClass}>{extraHeader}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#343434]">
          {rows.map((row) => (
            <MovementRow key={row.id} row={row} extra={renderExtra(row)} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

MovementTable.propTypes = {
  rows: PropTypes.array,
  extraHeader: PropTypes.string,
  renderExtra: PropTypes.func.isRequired,
};

const StorageOverview = () => {
  const { v2UiEnabled } = useV2Ui();
  const activeStore = useSelector((state) => state.store.activeStore);
  const [tab, setTab] = useState("comparison");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [lowOnly, setLowOnly] = useState(false);
  const [selection, setSelection] = useState(null);
  const [from, setFrom] = useState(defaultFromDate);
  const [to, setTo] = useState(() => getLocalDateString(new Date()));
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [movementStoreId, setMovementStoreId] = useState("");

  const rangeInvalid = from > to;
  const {
    data: overview,
    isLoading: overviewLoading,
    error: overviewError,
  } = useGetStorageOverviewQuery();
  const {
    data: mismatches,
    isLoading: mismatchLoading,
    error: mismatchError,
  } = useGetTransferMismatchesQuery(
    { from, to },
    { skip: rangeInvalid || tab !== "mismatches" }
  );

  const stores = useMemo(() => overview?.stores ?? [], [overview]);
  const items = useMemo(() => overview?.items ?? [], [overview]);

  useEffect(() => {
    if (stores.length === 0) return;
    const current = stores.find((store) => String(store._id) === String(movementStoreId));
    if (current) return;
    const preferred = stores.find((store) => String(store._id) === String(activeStore?._id));
    setMovementStoreId(String((preferred || stores[0])._id));
  }, [stores, activeStore, movementStoreId]);

  const movementStore = stores.find((store) => String(store._id) === String(movementStoreId)) || null;
  const categories = useMemo(() => {
    const names = new Set(items.map((row) => row.category).filter(Boolean));
    return [...names].sort((left, right) => left.localeCompare(right));
  }, [items]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((row) => {
      if (lowOnly && row.lowStoreCount < 1) return false;
      if (category !== "all" && row.category !== category) return false;
      if (!query) return true;
      return row.name.toLowerCase().includes(query) || row.code.toLowerCase().includes(query);
    });
  }, [items, search, category, lowOnly]);

  const problemCount = (mismatches?.notReceived?.length || 0)
    + (mismatches?.importWithoutExport?.length || 0)
    + (mismatches?.quantityDiffers?.length || 0);

  const tabs = [
    { id: "comparison", label: "All stores" },
    { id: "mismatches", label: problemCount ? `Transfer gaps (${problemCount})` : "Transfer gaps" },
  ];

  return (
    <div className="min-h-screen bg-[#1a1a1a] pb-36 lg:pb-24">
        <FeaturePageHeader
          title="Storage overview"
          tabs={tabs}
          activeTab={tab}
          onTabChange={setTab}
        />

        {tab === "comparison" ? (
          <div className="w-full px-6 py-6">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name or code..."
                className="min-w-[16rem] flex-1 rounded-lg border border-[#343434] bg-[#1f1f1f] px-4 py-2 text-sm text-[#f5f5f5] focus:border-brand focus:outline-none"
              />
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="rounded-lg border border-[#343434] bg-[#1f1f1f] px-3 py-2 text-sm text-[#f5f5f5] focus:border-brand focus:outline-none"
              >
                <option value="all">All categories</option>
                {categories.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setLowOnly((current) => !current)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  lowOnly
                    ? "bg-amber-500/30 text-amber-100"
                    : "border border-[#343434] bg-[#1f1f1f] text-[#ababab]"
                }`}
              >
                Low stock only
              </button>
              <span className="text-xs text-[#ababab]">
                <span className="mr-3 inline-block rounded bg-red-500/25 px-2 py-1 text-red-200">Out</span>
                <span className="inline-block rounded bg-amber-500/25 px-2 py-1 text-amber-100">Low</span>
              </span>
            </div>

            {overviewError ? (
              <ErrorBanner message={errorText(overviewError, "Failed to load storage overview")} />
            ) : null}

            {overviewLoading && items.length === 0 ? <FullScreenLoader /> : null}

            {!overviewLoading && !overviewError && filtered.length === 0 ? (
              <EmptyState
                icon={MdInventory}
                message={search || lowOnly || category !== "all" ? "No items match these filters" : "No storage items"}
              />
            ) : null}

            {filtered.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border border-[#343434]">
                <table className="w-full min-w-[960px]">
                  <thead className="bg-[#262626]">
                    <tr>
                      <th className={`${thClass} sticky left-0 z-[1] bg-[#262626]`}>Item</th>
                      {stores.map((store) => {
                        const lows = lowCountForStore(filtered, store._id);
                        const selected = String(store._id) === String(movementStoreId);
                        return (
                          <th key={store._id} className={`${thClass} ${selected ? "bg-brand/20 text-[#f5f5f5]" : ""}`}>
                            {store.name}
                            {store.code ? ` (${store.code})` : ""}
                            {lows > 0 ? (
                              <span className="ml-2 rounded bg-amber-500/30 px-1.5 py-0.5 text-[10px] text-amber-100">
                                {lows} low
                              </span>
                            ) : null}
                          </th>
                        );
                      })}
                      <th className={thClass}>Total</th>
                      <th className={thClass}>Lowest</th>
                      <th className={thClass}>Highest</th>
                      <th className={thClass}>Gap</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#343434]">
                    {filtered.map((row) => (
                      <tr key={row.code} className="bg-[#1f1f1f] hover:bg-[#262626]">
                        <td className={`${tdClass} sticky left-0 z-[1] bg-[#1f1f1f]`}>
                          <div className="font-medium">{row.name}</div>
                          <div className="text-xs text-[#ababab]">{row.code} · {row.unit}</div>
                        </td>
                        {stores.map((store) => {
                          const cell = row.stores?.[store._id];
                          const selected = String(store._id) === String(movementStoreId);
                          return (
                            <td key={store._id} className={`p-1 ${selected ? "bg-brand/10" : ""}`}>
                              <button
                                type="button"
                                onClick={() => setSelection({ row, store, cell: cell || null })}
                                className={`w-full rounded px-3 py-2 text-left text-sm ${cellClass(cell)}`}
                              >
                                {cell ? (
                                  <>
                                    <div>{formatQty(cell.currentStock)} {cell.unit}</div>
                                    <div className="text-[10px] opacity-80">
                                      min {formatQty(cell.minStock)}
                                      {cell.isActive ? "" : " · inactive"}
                                    </div>
                                  </>
                                ) : (
                                  <span>Add</span>
                                )}
                              </button>
                            </td>
                          );
                        })}
                        <td className={tdClass}>{formatQty(row.totalStock)} {row.unit}</td>
                        <td className={tdClass}>{extremeLabel(row.lowest, row.unit)}</td>
                        <td className={tdClass}>{extremeLabel(row.highest, row.unit)}</td>
                        <td className={`${tdClass} ${row.gap > 0 ? "text-amber-100" : ""}`}>
                          {formatQty(row.gap)} {row.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="w-full space-y-8 px-6 py-6">
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-sm text-[#ababab]">
                From
                <input
                  type="date"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                  className="mt-1 block rounded-lg border border-[#343434] bg-[#1f1f1f] px-3 py-2 text-[#f5f5f5]"
                />
              </label>
              <label className="text-sm text-[#ababab]">
                To
                <input
                  type="date"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  className="mt-1 block rounded-lg border border-[#343434] bg-[#1f1f1f] px-3 py-2 text-[#f5f5f5]"
                />
              </label>
            </div>
            {rangeInvalid ? (
              <ErrorBanner message="Start date must be on or before end date" />
            ) : null}
            {mismatchError ? (
              <ErrorBanner message={errorText(mismatchError, "Failed to load transfer gaps")} />
            ) : null}
            {mismatchLoading ? <FullScreenLoader /> : null}

            {!mismatchLoading && !rangeInvalid && mismatches ? (
              <>
                <section className="space-y-3">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-red-200">
                    <MdWarning />
                    Not received ({mismatches.notReceived?.length || 0})
                  </h2>
                  <p className="text-sm text-[#ababab]">
                    Exported to another store, and that store has no matching import yet. Find the stock or record the import.
                  </p>
                  <MovementTable
                    rows={mismatches.notReceived}
                    extraHeader="Age"
                    renderExtra={(row) => (
                      <span className={row.ageHours >= 48 ? "font-semibold text-red-300" : "text-amber-100"}>
                        {formatAge(row.ageHours)}
                      </span>
                    )}
                  />
                </section>

                <section className="space-y-3">
                  <h2 className="text-base font-semibold text-[#f5f5f5]">
                    Import with no export ({mismatches.importWithoutExport?.length || 0})
                  </h2>
                  <MovementTable
                    rows={mismatches.importWithoutExport}
                    extraHeader=""
                    renderExtra={() => "—"}
                  />
                </section>

                <section className="space-y-3">
                  <h2 className="text-base font-semibold text-[#f5f5f5]">
                    Quantity differs ({mismatches.quantityDiffers?.length || 0})
                  </h2>
                  {(mismatches.quantityDiffers || []).length === 0 ? (
                    <p className="text-sm text-[#ababab]">None in this date range.</p>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-[#343434]">
                      <table className="w-full min-w-[880px]">
                        <thead className="bg-[#262626]">
                          <tr>
                            <th className={thClass}>Item</th>
                            <th className={thClass}>From</th>
                            <th className={thClass}>To</th>
                            <th className={thClass}>Exported</th>
                            <th className={thClass}>Imported</th>
                            <th className={thClass}>Records</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#343434]">
                          {mismatches.quantityDiffers.map((pair) => (
                            <tr key={`${pair.export.id}-${pair.import.id}`} className="bg-[#1f1f1f]">
                              <td className={tdClass}>{pair.export.itemName} ({pair.export.itemCode})</td>
                              <td className={tdClass}>{pair.export.sourceStoreName}</td>
                              <td className={tdClass}>{pair.export.destinationStoreName}</td>
                              <td className={tdClass}>{formatQty(pair.export.quantity)} {pair.export.unit}</td>
                              <td className={tdClass}>{formatQty(pair.import.quantity)} {pair.import.unit}</td>
                              <td className={tdClass}>{pair.export.number} / {pair.import.number}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <details className="rounded-lg border border-[#343434] bg-[#1f1f1f] p-4">
                  <summary className="cursor-pointer text-sm font-medium text-[#ababab]">
                    Matched transfers ({mismatches.matched?.length || 0})
                  </summary>
                  <div className="mt-4">
                    <MovementTable
                      rows={(mismatches.matched || []).map((pair) => pair.export)}
                      extraHeader="Import"
                      renderExtra={(row) => {
                        const pair = mismatches.matched.find((entry) => entry.export.id === row.id);
                        return pair ? `${pair.import.number} · ${formatQty(pair.import.quantity)}` : "—";
                      }}
                    />
                  </div>
                </details>
              </>
            ) : null}
          </div>
        )}

      <ItemConfigSheet selection={selection} onClose={() => setSelection(null)} />

      <div
        className={`fixed z-30 border-t border-[#343434] bg-[#1a1a1a]/95 px-4 py-3 backdrop-blur-sm ${
          v2UiEnabled
            ? "inset-x-0 bottom-16 lg:bottom-0 lg:left-14"
            : "bottom-0 left-14 right-0"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex min-w-[16rem] flex-1 items-center gap-2 text-sm text-[#ababab]">
            <MdStore className="shrink-0 text-yellow-400" size={20} />
            <span className="shrink-0">Store</span>
            <select
              value={movementStoreId}
              onChange={(event) => setMovementStoreId(event.target.value)}
              disabled={stores.length === 0}
              className="min-w-0 flex-1 rounded-lg border border-[#343434] bg-[#1f1f1f] px-3 py-2 text-sm font-medium text-[#f5f5f5] focus:border-brand focus:outline-none disabled:opacity-50"
            >
              {stores.length === 0 ? <option value="">No stores</option> : null}
              {stores.map((store) => (
                <option key={store._id} value={store._id}>
                  {store.name}{store.code ? ` (${store.code})` : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              disabled={!movementStore}
              className="flex min-h-[44px] items-center gap-2 rounded-full border border-[#343434] bg-[#262626] px-4 py-2 text-sm font-semibold text-[#f5f5f5] disabled:opacity-50"
            >
              <MdInput size={18} />
              Import
            </button>
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              disabled={!movementStore}
              className="flex min-h-[44px] items-center gap-2 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-[#f5f5f5] disabled:opacity-50"
            >
              <MdOutput size={18} />
              Export
            </button>
          </div>
        </div>
      </div>

      <ImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        mode="create"
        store={movementStore}
      />
      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        mode="create"
        store={movementStore}
      />
    </div>
  );
};

export default StorageOverview;
