import type { KeyboardEvent, ReactElement } from "react";
import { MdWarning } from "react-icons/md";
import type { StorageItem } from "@/types/storage";

interface LowStockAlertProps {
  items: StorageItem[];
  /** Tapping the card opens storage, but only in the V2 UI. */
  v2UiEnabled: boolean;
  onOpenStorage: () => void;
}

/** The low-stock items for the day, tappable to open storage in the V2 UI. Renders nothing when there are none. */
export const LowStockAlert = ({ items, v2UiEnabled, onOpenStorage }: LowStockAlertProps): ReactElement | null => {
  if (items.length === 0) return null;

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpenStorage();
    }
  };

  return (
    <div className="px-4 sm:px-8 mt-6">
      <div
        role={v2UiEnabled ? "button" : undefined}
        tabIndex={v2UiEnabled ? 0 : undefined}
        onClick={v2UiEnabled ? onOpenStorage : undefined}
        onKeyDown={v2UiEnabled ? handleKeyDown : undefined}
        className={`bg-surface-input rounded-lg p-6 border border-red-900/40 ${
          v2UiEnabled ? "cursor-pointer transition-colors hover:border-red-700/60 hover:bg-surface-hover active:scale-[0.99]" : ""
        }`}
      >
        <div className="flex items-center gap-2 mb-4">
          <MdWarning className="text-red-400" size={20} />
          <h2 className="text-content text-lg font-semibold">Low Stock Alert</h2>
          <span className="text-xs text-red-300 bg-red-900/30 px-2 py-0.5 rounded-full ml-auto">
            {items.length} item{items.length > 1 ? "s" : ""} below minimum
          </span>
        </div>
        {v2UiEnabled ? <p className="mb-4 text-xs text-content-muted">Tap to open storage</p> : null}

        <div className="space-y-3 max-h-[400px] overflow-y-auto scrollbar-hide">
          {items.map((item) => {
            const ratio = item.minStock > 0 ? item.currentStock / item.minStock : 0;
            const isOutOfStock = item.currentStock === 0;
            const pctWidth = Math.min(ratio * 100, 100);

            return (
              <div
                key={item._id}
                className={`flex items-center gap-4 p-3 rounded-lg border ${
                  isOutOfStock ? "bg-red-950/30 border-red-800/50" : "bg-yellow-950/20 border-yellow-800/30"
                }`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-content font-medium text-sm truncate">{item.name}</span>
                    {isOutOfStock && (
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-red-400 bg-red-900/40 px-1.5 py-0.5 rounded">
                        Out
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1.5">
                    <div className="flex-1 h-1.5 bg-surface-raised rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isOutOfStock ? "bg-red-500" : ratio <= 0.5 ? "bg-red-400" : "bg-yellow-400"
                        }`}
                        style={{ width: `${pctWidth}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className={`text-sm font-bold ${isOutOfStock ? "text-red-400" : "text-yellow-400"}`}>
                    {item.currentStock}
                  </span>
                  <span className="text-xs text-content-muted"> / {item.minStock} {item.unit}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
