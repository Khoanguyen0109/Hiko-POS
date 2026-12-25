import { FaSearch, FaClock } from "react-icons/fa";
import OrderList from "./OrderList";
import { useMemo } from "react";
import { ROUTES } from "../../constants";
import { useGetOrdersQuery } from "../../redux/api/endpoints";
import { unwrapList } from "../../redux/api/queryResult";
import { ORDER_STATUS } from "@/constants/order";
import { getVietnamToday } from "@/shared/lib/date";

const RecentOrders = () => {
  const today = getVietnamToday();
  const { data: ordersResult, isLoading: loading } = useGetOrdersQuery({
    startDate: today,
    endDate: today,
  });
  const items = unwrapList(ordersResult);

  const ordersInProgress = useMemo(() => {
    return items?.filter(order => order.orderStatus === ORDER_STATUS.PROGRESS) || [];
  }, [items]);

  return (
    <div className="px-8 mt-6">
      <div className="bg-surface w-full h-[450px] rounded-lg">
        <div className="flex justify-between items-center px-6 py-4">
          <h1 className="text-content text-lg font-semibold tracking-wide flex items-center gap-2">
            <FaClock className="text-orange-500" />
            Orders in Progress
          </h1>
          <a href={ROUTES.ORDERS} className="text-[#025cca] text-sm font-semibold">
            View all
          </a>
        </div>

        <div className="flex items-center gap-4 bg-surface-raised rounded-[15px] px-6 py-4 mx-6">
          <FaSearch className="text-content" />
          <input
            type="text"
            placeholder="Search orders in progress"
            className="bg-surface-raised outline-none text-content"
          />
        </div>

        {/* Order list */}
        <div className="mt-4 px-6 overflow-y-scroll h-[300px] scrollbar-hide">
          {loading ? (
            <p className="col-span-3 text-gray-500">Loading orders...</p>
          ) : ordersInProgress?.length > 0 ? (
            ordersInProgress.map((order) => {
              return <OrderList key={order._id} order={order} />;
            })
          ) : (
            <p className="col-span-3 text-gray-500">No orders in progress</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default RecentOrders;
