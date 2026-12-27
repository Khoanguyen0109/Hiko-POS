import { memo } from "react";
import type { ReactElement } from "react";
import { MdInventory } from "react-icons/md";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/shared/LoadingState";
import StorageStockCard from "@/features/storage/StorageStockCard";
import type { StorageItem } from "@/types/storage";

const thClass = "px-4 py-3 text-left text-xs font-medium text-content-muted uppercase tracking-wider";
const tdClass = "px-4 py-3 text-sm text-content whitespace-nowrap";

interface StockListProps {
  items: StorageItem[];
  loading: boolean;
  searchQuery?: string;
}

const StockTable = memo(({ items, loading, searchQuery = "" }: StockListProps): ReactElement | null => {
  if (loading) return <LoadingState message="Loading stock..." />;

  const activeItems = items.filter((item) => item.isActive);
  if (activeItems.length === 0) {
    return <EmptyState icon={MdInventory} message={searchQuery.trim() ? "No items match your search" : "No items in storage"} />;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[420px]">
        <thead className="bg-surface-input">
          <tr>
            <th className={`${thClass} sticky left-0 bg-surface-input z-[1]`}>Item</th>
            <th className={thClass}>Current Stock</th>
            <th className={thClass}>Avg Cost</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {activeItems.map((item) => {
            const isOut = item.currentStock === 0;
            const isLow = !isOut && item.currentStock <= item.minStock;
            return (
              <tr
                key={item._id}
                className={`transition-colors ${
                  isOut ? "bg-red-950/20 hover:bg-red-950/30" : isLow ? "bg-yellow-950/15 hover:bg-yellow-950/25" : "bg-surface-raised hover:bg-surface-input"
                }`}
              >
                <td
                  className={`${tdClass} sticky left-0 z-[1] shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)] ${
                    isOut ? "bg-red-950/20" : isLow ? "bg-yellow-950/15" : "bg-surface-raised"
                  }`}
                >
                  <span className="font-medium">{item.name}</span>
                </td>
                <td className={tdClass}>
                  <span className={`font-bold ${isOut ? "text-red-400" : isLow ? "text-yellow-400" : "text-green-400"}`}>{item.currentStock}</span>
                  {item.unit ? <span className="ml-1 text-content-muted">{item.unit}</span> : null}
                </td>
                <td className={tdClass}>
                  {(item.averageCost ?? 0).toLocaleString("vi-VN")}
                  <span className="ml-1 text-content-muted text-xs">VND{item.unit ? `/${item.unit}` : ""}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});
StockTable.displayName = "StockTable";

const StockCards = memo(({ items, loading, searchQuery = "" }: StockListProps): ReactElement | null => {
  if (loading) return <LoadingState message="Loading stock..." />;

  const activeItems = items.filter((item) => item.isActive);
  if (activeItems.length === 0) {
    return <EmptyState icon={MdInventory} message={searchQuery.trim() ? "No items match your search" : "No items in storage"} />;
  }

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {activeItems.map((item) => (
        <StorageStockCard key={item._id} item={item} />
      ))}
    </div>
  );
});
StockCards.displayName = "StockCards";

interface StockSectionProps extends StockListProps {
  v2UiEnabled: boolean;
}

/** Current stock of the active store: cards and a table on the v2 UI, only the table otherwise. */
export const StockSection = ({ v2UiEnabled, ...listProps }: StockSectionProps): ReactElement =>
  v2UiEnabled ? (
    <>
      <div className="md:hidden">
        <StockCards {...listProps} />
      </div>
      <div className="hidden md:block">
        <StockTable {...listProps} />
      </div>
    </>
  ) : (
    <StockTable {...listProps} />
  );
