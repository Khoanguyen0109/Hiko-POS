import type { ChangeEvent, ReactElement } from "react";
import { MdInventory } from "react-icons/md";
import EmptyState from "@/components/shared/EmptyState";
import ErrorBanner from "@/components/shared/ErrorBanner";
import FullScreenLoader from "@/components/shared/FullScreenLoader";
import { cn } from "@/shared/lib/cn";
import { getErrorMessage } from "@/shared/lib/apiError";
import type { StorageOverviewCell, StorageOverviewItem, StorageOverviewStore } from "@/types/storage";
import type { StorageOverviewSelection } from "./useStorageOverviewData";

const thClass = "px-4 py-3 text-left text-xs font-medium text-content-muted uppercase tracking-wider";
const tdClass = "px-4 py-3 text-sm text-content whitespace-nowrap";

const formatQty = (value: number | undefined): string => {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return number.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
};

const extremeLabel = (extreme: { stock: number; storeCode?: string; storeName?: string } | undefined, unit: string): string => {
  if (!extreme) return "—";
  const store = extreme.storeCode || extreme.storeName || "Store";
  return `${formatQty(extreme.stock)} ${unit} · ${store}`;
};

const cellClass = (cell: (StorageOverviewCell & { isOutOfStock?: boolean; isLowStock?: boolean }) | undefined): string => {
  if (!cell) return "text-[#666]";
  if (!cell.isActive) return "text-[#8a8a8a]";
  if (cell.isOutOfStock) return "bg-red-500/25 text-red-200";
  if (cell.isLowStock) return "bg-amber-500/25 text-amber-100";
  return "text-content";
};

const lowCountForStore = (items: StorageOverviewItem[], storeId: string): number =>
  items.filter((row) => {
    const cell = row.stores?.[storeId];
    return cell?.isActive && (cell.isOutOfStock || cell.isLowStock);
  }).length;

interface ComparisonSectionProps {
  stores: StorageOverviewStore[];
  filtered: StorageOverviewItem[];
  search: string;
  onSearchChange: (value: string) => void;
  category: string;
  onCategoryChange: (value: string) => void;
  categories: string[];
  lowOnly: boolean;
  onLowOnlyToggle: () => void;
  loading: boolean;
  error?: { data?: unknown };
  onSelectCell: (selection: StorageOverviewSelection) => void;
}

/** The "all stores" tab: filters, and a table comparing every store's stock of each item. */
export const ComparisonSection = ({
  stores,
  filtered,
  search,
  onSearchChange,
  category,
  onCategoryChange,
  categories,
  lowOnly,
  onLowOnlyToggle,
  loading,
  error,
  onSelectCell,
}: ComparisonSectionProps): ReactElement => (
  <div className="w-full px-6 py-6">
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <input
        type="text"
        value={search}
        onChange={(event: ChangeEvent<HTMLInputElement>) => onSearchChange(event.target.value)}
        placeholder="Search by name or code..."
        className="min-w-[16rem] flex-1 rounded-lg border border-line bg-surface-raised px-4 py-2 text-sm text-content focus:border-brand focus:outline-none"
      />
      <select
        value={category}
        onChange={(event: ChangeEvent<HTMLSelectElement>) => onCategoryChange(event.target.value)}
        className="rounded-lg border border-line bg-surface-raised px-3 py-2 text-sm text-content focus:border-brand focus:outline-none"
      >
        <option value="all">All categories</option>
        {categories.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={onLowOnlyToggle}
        className={`rounded-lg px-3 py-2 text-sm font-medium ${
          lowOnly ? "bg-amber-500/30 text-amber-100" : "border border-line bg-surface-raised text-content-muted"
        }`}
      >
        Low stock only
      </button>
      <span className="text-xs text-content-muted">
        <span className="mr-3 inline-block rounded bg-red-500/25 px-2 py-1 text-red-200">Out</span>
        <span className="inline-block rounded bg-amber-500/25 px-2 py-1 text-amber-100">Low</span>
      </span>
    </div>

    {error ? <ErrorBanner message={getErrorMessage(error, "Failed to load storage overview")} /> : null}

    {loading && filtered.length === 0 ? <FullScreenLoader /> : null}

    {!loading && !error && filtered.length === 0 ? (
      <EmptyState icon={MdInventory} message={search || lowOnly || category !== "all" ? "No items match these filters" : "No storage items"} />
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
                    {lows > 0 ? <span className="ml-2 rounded bg-amber-500/30 px-1.5 py-0.5 text-[10px] text-amber-100">{lows} low</span> : null}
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
                  <div className="text-xs text-content-muted">
                    {row.code} · {row.unit}
                  </div>
                </td>
                {stores.map((store) => {
                  const cell = row.stores?.[store._id];
                  return (
                    <td key={store._id} className="p-1">
                      <button
                        type="button"
                        onClick={() => onSelectCell({ row, store, cell: cell || null })}
                        className={`w-full rounded px-3 py-2 text-left text-sm ${cellClass(cell)}`}
                      >
                        {cell ? (
                          <>
                            <div>
                              {formatQty(cell.currentStock)} {cell.unit}
                            </div>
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
                <td className={tdClass}>
                  {formatQty(row.totalStock)} {row.unit}
                </td>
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
);
