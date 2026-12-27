import { MdChevronLeft, MdChevronRight } from "react-icons/md";
import type { OrdersPagination as OrdersPaginationData } from "./useOrdersListData";

export interface OrdersPaginationProps {
  pagination: OrdersPaginationData;
  isFetching: boolean;
  onPageChange: (updater: number | ((page: number) => number)) => void;
}

/** Numbered pagination for the orders grid, with an ellipsis around far-away pages. */
const OrdersPagination = ({ pagination, isFetching, onPageChange }: OrdersPaginationProps): JSX.Element => {
  const pageItems = Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
    .filter((p) => p === 1 || p === pagination.totalPages || Math.abs(p - pagination.page) <= 1)
    .reduce<(number | "…")[]>((acc, p, idx, arr) => {
      if (idx > 0 && p - arr[idx - 1] > 1) acc.push("…");
      acc.push(p);
      return acc;
    }, []);

  return (
    <div className="flex items-center justify-between px-4 sm:px-10 py-3 border-t border-line bg-surface">
      <span className="text-xs text-content-muted">
        Page {pagination.page} of {pagination.totalPages} &nbsp;·&nbsp; {pagination.total} total
      </span>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onPageChange((p) => Math.max(1, p - 1))}
          disabled={!pagination.hasPrev || isFetching}
          className="p-1.5 rounded-lg bg-surface-input border border-line text-content-muted hover:text-content hover:bg-line disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <MdChevronLeft size={18} />
        </button>

        {pageItems.map((item, idx) =>
          item === "…" ? (
            <span key={`ellipsis-${idx}`} className="text-content-muted text-sm px-1">
              …
            </span>
          ) : (
            <button
              key={item}
              onClick={() => onPageChange(item)}
              disabled={isFetching}
              className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${
                item === pagination.page
                  ? "bg-brand text-content"
                  : "bg-surface-input text-content-muted hover:bg-line hover:text-content border border-line"
              }`}
            >
              {item}
            </button>
          )
        )}

        <button
          onClick={() => onPageChange((p) => Math.min(pagination.totalPages, p + 1))}
          disabled={!pagination.hasNext || isFetching}
          className="p-1.5 rounded-lg bg-surface-input border border-line text-content-muted hover:text-content hover:bg-line disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <MdChevronRight size={18} />
        </button>
      </div>
    </div>
  );
};

export default OrdersPagination;
