import { useMemo, useState } from "react";
import PropTypes from "prop-types";
import { MdInventory, MdWarning, MdInput, MdOutput } from "react-icons/md";
import {
  useGetStorageOverviewQuery,
  useGetTransferMismatchesQuery,
} from "../redux/api/endpoints";
import FeaturePageHeader from "../components/shared/FeaturePageHeader";
import FullScreenLoader from "../components/shared/FullScreenLoader";
import ErrorBanner from "../components/shared/ErrorBanner";
import EmptyState from "../components/shared/EmptyState";
import ImportModal from "../components/storage/ImportModal";
import ExportModal from "../components/storage/ExportModal";
import StoreItemSheet from "../components/storage/StoreItemSheet";
import { cn } from "@/shared/lib/cn";
import { formatInstantDateTime, getDateRangeByPeriod, getVietnamToday } from "@/shared/lib/date";
import { getErrorMessage } from "@/shared/lib/apiError";

const thClass = "px-4 py-3 text-left text-xs font-medium text-content-muted uppercase tracking-wider";
const tdClass = "px-4 py-3 text-sm text-content whitespace-nowrap";

function formatQty(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return number.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
}

function formatWhen(value) {
  return formatInstantDateTime(value, "timeFirst") || "—";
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
  return getDateRangeByPeriod("last30days").start;
}

function cellClass(cell) {
  if (!cell) return "text-[#666]";
  if (!cell.isActive) return "text-[#8a8a8a]";
  if (cell.isOutOfStock) return "bg-red-500/25 text-red-200";
  if (cell.isLowStock) return "bg-amber-500/25 text-amber-100";
  return "text-content";
}

function lowCountForStore(items, storeId) {
  return items.filter((row) => {
    const cell = row.stores?.[storeId];
    return cell?.isActive && (cell.isOutOfStock || cell.isLowStock);
  }).length;
}

function MovementRow({ row, extra }) {
  return (
    <tr className="bg-surface-raised">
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
    return <p className="text-sm text-content-muted">None in this date range.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[880px]">
        <thead className="bg-surface-input">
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
        <tbody className="divide-y divide-line">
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
  const [tab, setTab] = useState("comparison");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [lowOnly, setLowOnly] = useState(false);
  const [selection, setSelection] = useState(null);
  const [from, setFrom] = useState(defaultFromDate);
  const [to, setTo] = useState(getVietnamToday);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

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

  // An open form also gets what a refetch brings; the row can change its name, the copy keeps its id.
  const selectedId = selection?.cell?.itemId;
  const currentCell = selectedId
    ? items.map((row) => row.stores[selection.store._id]).find((cell) => cell?.itemId === selectedId)
    : null;

  const problemCount = (mismatches?.notReceived?.length || 0)
    + (mismatches?.importWithoutExport?.length || 0)
    + (mismatches?.quantityDiffers?.length || 0);

  const tabs = [
    { id: "comparison", label: "All stores" },
    { id: "mismatches", label: problemCount ? `Transfer gaps (${problemCount})` : "Transfer gaps" },
  ];

  return (
    <div className="min-h-screen bg-surface">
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
                className="min-w-[16rem] flex-1 rounded-lg border border-line bg-surface-raised px-4 py-2 text-sm text-content focus:border-brand focus:outline-none"
              />
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="rounded-lg border border-line bg-surface-raised px-3 py-2 text-sm text-content focus:border-brand focus:outline-none"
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
                    : "border border-line bg-surface-raised text-content-muted"
                }`}
              >
                Low stock only
              </button>
              <span className="text-xs text-content-muted">
                <span className="mr-3 inline-block rounded bg-red-500/25 px-2 py-1 text-red-200">Out</span>
                <span className="inline-block rounded bg-amber-500/25 px-2 py-1 text-amber-100">Low</span>
              </span>
            </div>

            {overviewError ? (
              <ErrorBanner message={getErrorMessage(overviewError, "Failed to load storage overview")} />
            ) : null}

            {overviewLoading && items.length === 0 ? <FullScreenLoader /> : null}

            {!overviewLoading && !overviewError && filtered.length === 0 ? (
              <EmptyState
                icon={MdInventory}
                message={search || lowOnly || category !== "all" ? "No items match these filters" : "No storage items"}
              />
            ) : null}

            {filtered.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border border-line">
                <table className="w-full min-w-[960px]">
                  <thead className="bg-surface-input">
                    <tr>
                      <th className={`${thClass} sticky left-0 z-[1] bg-surface-input`}>Item</th>
                      {stores.map((store) => {
                        const lows = lowCountForStore(filtered, store._id);
                        return (
                          <th key={store._id} className={thClass}>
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
                  <tbody className="divide-y divide-line">
                    {filtered.map((row) => (
                      <tr key={row.code} className="bg-surface-raised hover:bg-surface-input">
                        <td className={`${tdClass} sticky left-0 z-[1] bg-surface-raised`}>
                          <div className="font-medium">{row.name}</div>
                          <div className="text-xs text-content-muted">{row.code} · {row.unit}</div>
                        </td>
                        {stores.map((store) => {
                          const cell = row.stores?.[store._id];
                          return (
                            <td key={store._id} className="p-1">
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
                        <td className={cn(tdClass, row.gap > 0 && "text-amber-100")}>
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
              <label className="text-sm text-content-muted">
                From
                <input
                  type="date"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                  className="mt-1 block rounded-lg border border-line bg-surface-raised px-3 py-2 text-content"
                />
              </label>
              <label className="text-sm text-content-muted">
                To
                <input
                  type="date"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  className="mt-1 block rounded-lg border border-line bg-surface-raised px-3 py-2 text-content"
                />
              </label>
            </div>
            {rangeInvalid ? (
              <ErrorBanner message="Start date must be on or before end date" />
            ) : null}
            {mismatchError ? (
              <ErrorBanner message={getErrorMessage(mismatchError, "Failed to load transfer gaps")} />
            ) : null}
            {mismatchLoading ? <FullScreenLoader /> : null}

            {!mismatchLoading && !rangeInvalid && mismatches ? (
              <>
                <section className="space-y-3">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-red-200">
                    <MdWarning />
                    Not received ({mismatches.notReceived?.length || 0})
                  </h2>
                  <p className="text-sm text-content-muted">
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
                  <h2 className="text-base font-semibold text-content">
                    Import with no export ({mismatches.importWithoutExport?.length || 0})
                  </h2>
                  <MovementTable
                    rows={mismatches.importWithoutExport}
                    extraHeader=""
                    renderExtra={() => "—"}
                  />
                </section>

                <section className="space-y-3">
                  <h2 className="text-base font-semibold text-content">
                    Quantity differs ({mismatches.quantityDiffers?.length || 0})
                  </h2>
                  {(mismatches.quantityDiffers || []).length === 0 ? (
                    <p className="text-sm text-content-muted">None in this date range.</p>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-line">
                      <table className="w-full min-w-[880px]">
                        <thead className="bg-surface-input">
                          <tr>
                            <th className={thClass}>Item</th>
                            <th className={thClass}>From</th>
                            <th className={thClass}>To</th>
                            <th className={thClass}>Exported</th>
                            <th className={thClass}>Imported</th>
                            <th className={thClass}>Records</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {mismatches.quantityDiffers.map((pair) => (
                            <tr key={`${pair.export.id}-${pair.import.id}`} className="bg-surface-raised">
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

                <details className="rounded-lg border border-line bg-surface-raised p-4">
                  <summary className="cursor-pointer text-sm font-medium text-content-muted">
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

      <StoreItemSheet
        selection={selection && { ...selection, cell: currentCell ?? selection.cell }}
        onClose={() => setSelection(null)}
      />

      <div className="fixed bottom-24 right-4 z-30 flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={() => setImportOpen(true)}
          className="flex min-h-[48px] items-center gap-2 rounded-full border border-line bg-surface-input px-4 py-2 text-sm font-semibold text-content shadow-lg"
        >
          <MdInput size={18} />
          Import
        </button>
        <button
          type="button"
          onClick={() => setExportOpen(true)}
          className="flex min-h-[48px] items-center gap-2 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-content shadow-lg"
        >
          <MdOutput size={18} />
          Export
        </button>
      </div>

      <ImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        mode="create"
        storeOptions={stores}
      />
      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        mode="create"
        storeOptions={stores}
      />
    </div>
  );
};

export default StorageOverview;
