import type { RefObject } from "react";
import { MdFilterList } from "react-icons/md";
import OrderCard from "@/features/orders/list/OrderCard";
import EmptyState from "@/components/shared/EmptyState";
import type { Order } from "@/types/order";
import type { StatusButton } from "./useOrdersListData";

export interface OrdersGridProps {
  scrollContainerRef: RefObject<HTMLDivElement>;
  orders: Order[];
  status: StatusButton["key"];
  isAdmin: boolean;
  onResetFilters: () => void;
}

/** The orders grid, with the empty state shown when the current filters match nothing. */
const OrdersGrid = ({ scrollContainerRef, orders, status, isAdmin, onResetFilters }: OrdersGridProps): JSX.Element => (
  <div
    ref={scrollContainerRef}
    className="px-4 sm:px-10 py-4 overflow-y-scroll scrollbar-hide h-[calc(100vh-370px)] sm:h-[calc(100%-330px)]"
  >
    {orders.length > 0 ? (
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        {orders.map((order) => (
          <OrderCard key={order._id} order={order} />
        ))}
      </div>
    ) : (
      <EmptyState
        icon={MdFilterList}
        variant="rich"
        title="No Orders Found"
        message={
          status === "all"
            ? isAdmin
              ? "No orders found for the selected date range. Try selecting a different date or check if there are any orders in the system."
              : "No orders found in the system. Orders will appear here once customers start placing them."
            : isAdmin
            ? `No orders with status "${status}" found for the selected date range. Try changing the status filter or date range.`
            : `No orders with status "${status}" found. Try changing the status filter.`
        }
        action={{
          label: "Reset Filters",
          onClick: onResetFilters,
        }}
      />
    )}
  </div>
);

export default OrdersGrid;
