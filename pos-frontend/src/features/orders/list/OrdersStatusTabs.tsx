import { ORDER_STATUS } from "@/constants/order";
import type { StatusButton } from "./useOrdersListData";

export interface OrdersStatusTabsProps {
  statusButtons: StatusButton[];
  status: StatusButton["key"];
  onSelect: (status: StatusButton["key"]) => void;
}

/** The All / Web / status tabs above the orders grid, each with a live count. */
const OrdersStatusTabs = ({ statusButtons, status, onSelect }: OrdersStatusTabsProps): JSX.Element => (
  <div className="px-4 sm:px-10 py-4 border-b border-line">
    <div className="flex items-center gap-2">
      {statusButtons.map(({ key, label, shortLabel, count }) => (
        <button
          key={key}
          type="button"
          onClick={() => onSelect(key)}
          className={`flex min-h-[40px] min-w-0 flex-1 items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold transition-all duration-200 sm:flex-none sm:justify-start sm:gap-1.5 sm:px-4 sm:text-sm sm:font-medium ${
            status === key
              ? key === ORDER_STATUS.CANCELLED
                ? "bg-red-600 text-white"
                : "bg-brand text-content"
              : key === ORDER_STATUS.CANCELLED
              ? "bg-surface-input text-red-400 hover:bg-red-900/30 hover:text-red-300 border border-red-800/50"
              : "bg-surface-input text-content-muted hover:bg-line hover:text-content border border-line"
          }`}
        >
          <span className="sm:hidden">{shortLabel}</span>
          <span className="hidden sm:inline">{label}</span>
          <span
            className={`px-2 py-0.5 rounded-full text-xs ${
              status === key
                ? key === ORDER_STATUS.CANCELLED
                  ? "bg-white/20 text-white"
                  : "bg-surface-raised/20 text-content"
                : key === ORDER_STATUS.CANCELLED
                ? "bg-red-800/50 text-red-300"
                : "bg-line text-content-muted"
            }`}
          >
            {count}
          </span>
        </button>
      ))}
    </div>
  </div>
);

export default OrdersStatusTabs;
