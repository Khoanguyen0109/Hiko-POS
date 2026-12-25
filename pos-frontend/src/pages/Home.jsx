import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import HomeHeader from "../components/v2/HomeHeader";
import { BsCashCoin } from "react-icons/bs";
import { GrInProgress } from "react-icons/gr";
import { MdRestaurantMenu, MdAccountBalance, MdMoney, MdStore, MdStorefront, MdAccessTime, MdWarning, MdLocalOffer } from "react-icons/md";
import MiniCard from "../components/home/MiniCard";
import RecentOrders from "../components/home/RecentOrders";
import { useV2Ui } from "../hooks/useV2Ui";
import { ROUTES } from "../constants";
import { useGetOrdersQuery, useGetLowStockItemsQuery } from "../redux/api/endpoints";
import { unwrapList } from "../redux/api/queryResult";
import { getOrderRewardDiscount } from "../utils/orderBills";
import { ORDER_STATUS, PAYMENT_METHOD, VENDOR } from "@/constants/order";
import { getDateRangeByPeriod, getVietnamToday } from "@/shared/lib/date";
import { formatVND } from "@/shared/lib/money";

const EMPTY_VENDOR_BREAKDOWN = {
  [VENDOR.NONE]: { earnings: 0, orders: 0 },
  [VENDOR.SHOPEE]: { earnings: 0, orders: 0 },
  [VENDOR.GRAB]: { earnings: 0, orders: 0 },
  [VENDOR.BE_FOOD]: { earnings: 0, orders: 0 },
  [VENDOR.XANH_SM]: { earnings: 0, orders: 0 },
};

const EMPTY_ORDER_STATS = {
  totalEarnings: 0,
  totalOrders: 0,
  completedOrders: 0,
  inProgressOrders: 0,
  totalInProgressValue: 0,
  totalDishesOrdered: 0,
  totalCash: 0,
  totalBanking: 0,
  vendorBreakdown: EMPTY_VENDOR_BREAKDOWN,
  totalPromotionDiscount: 0,
  totalRewardDiscount: 0,
  totalDiscount: 0,
  discountedOrders: 0,
};

const computeOrderStats = (orders) => {
  if (!orders || orders.length === 0) {
    return EMPTY_ORDER_STATS;
  }

  const completedOrders = orders.filter(
    (order) => order.orderStatus === ORDER_STATUS.COMPLETED
  );
  const inProgressOrders = orders.filter(
    (order) => order.orderStatus === ORDER_STATUS.PROGRESS
  );

  const totalInProgressValue = inProgressOrders.reduce(
    (sum, order) => sum + (order.bills?.totalWithTax || 0),
    0
  );
  const totalEarnings = completedOrders.reduce(
    (sum, order) => sum + (order.bills?.totalWithTax || 0),
    0
  );
  const totalCash = completedOrders
    .filter((order) => order.paymentMethod === PAYMENT_METHOD.CASH)
    .reduce((sum, order) => sum + (order.bills?.totalWithTax || 0), 0);
  const totalBanking = completedOrders
    .filter(
      (order) =>
        order.paymentMethod === PAYMENT_METHOD.BANKING &&
        (order.thirdPartyVendor === VENDOR.NONE || !order.thirdPartyVendor)
    )
    .reduce((sum, order) => sum + (order.bills?.totalWithTax || 0), 0);

  const totalDishesOrdered = orders.reduce((sum, order) => {
    if (order.orderStatus === ORDER_STATUS.CANCELLED) return sum;
    if (order.items && Array.isArray(order.items)) {
      return (
        sum +
        order.items.reduce((itemSum, item) => itemSum + (item.quantity || 0), 0)
      );
    }
    return sum;
  }, 0);

  const vendorBreakdown = {
    [VENDOR.NONE]: { earnings: 0, orders: 0 },
    [VENDOR.SHOPEE]: { earnings: 0, orders: 0 },
    [VENDOR.GRAB]: { earnings: 0, orders: 0 },
    [VENDOR.BE_FOOD]: { earnings: 0, orders: 0 },
    [VENDOR.XANH_SM]: { earnings: 0, orders: 0 },
  };

  completedOrders.forEach((order) => {
    const vendor = order.thirdPartyVendor || VENDOR.NONE;
    const earnings = order.bills?.totalWithTax || 0;
    if (vendorBreakdown[vendor]) {
      vendorBreakdown[vendor].earnings += earnings;
      vendorBreakdown[vendor].orders += 1;
    }
  });

  const activeOrders = orders.filter((order) => order.orderStatus !== ORDER_STATUS.CANCELLED);
  const totalPromotionDiscount = activeOrders.reduce(
    (sum, order) => sum + (order.bills?.promotionDiscount || 0),
    0
  );
  const totalRewardDiscount = activeOrders.reduce(
    (sum, order) => sum + getOrderRewardDiscount(order),
    0
  );
  const discountedOrders = activeOrders.filter((order) => {
    const promotionDiscount = order.bills?.promotionDiscount || 0;
    const rewardDiscount = getOrderRewardDiscount(order);
    return promotionDiscount > 0 || rewardDiscount > 0;
  }).length;

  return {
    totalEarnings,
    totalOrders: orders.length,
    completedOrders: completedOrders.length,
    inProgressOrders: inProgressOrders.length,
    totalInProgressValue,
    totalDishesOrdered,
    totalCash,
    totalBanking,
    vendorBreakdown,
    totalPromotionDiscount,
    totalRewardDiscount,
    totalDiscount: totalPromotionDiscount + totalRewardDiscount,
    discountedOrders,
  };
};

const getDayChange = (current, previous) => {
  if (previous === 0) {
    if (current === 0) return { text: "0.0%", direction: "flat" };
    return null;
  }

  const percent = ((current - previous) / previous) * 100;
  const rounded = Math.round(percent * 10) / 10;
  if (rounded === 0) return { text: "0.0%", direction: "flat" };

  return {
    text: `${rounded.toFixed(1)}%`,
    direction: rounded > 0 ? "up" : "down",
  };
};

const Home = () => {
  const navigate = useNavigate();
  const { v2UiEnabled } = useV2Ui();
  const today = getVietnamToday();
  const yesterday = getDateRangeByPeriod("yesterday").start;
  const { data: ordersResult, isLoading: loading } = useGetOrdersQuery({
    startDate: today,
    endDate: today,
  });
  const {
    data: yesterdayOrdersResult,
    isLoading: yesterdayLoading,
    isError: yesterdayError,
  } = useGetOrdersQuery({
    startDate: yesterday,
    endDate: yesterday,
  });
  const { data: lowStockResult } = useGetLowStockItemsQuery();
  const orders = unwrapList(ordersResult);
  const yesterdayOrders = unwrapList(yesterdayOrdersResult);
  const lowStockItems = unwrapList(lowStockResult);

  useEffect(() => {
    document.title = "POS | Home";
  }, []);

  const sortedLowStock = useMemo(() => {
    if (!lowStockItems || lowStockItems.length === 0) return [];
    return [...lowStockItems]
      .sort((a, b) => (a.currentStock / (a.minStock || 1)) - (b.currentStock / (b.minStock || 1)));
  }, [lowStockItems]);

  const todayStats = useMemo(() => computeOrderStats(orders), [orders]);
  const yesterdayStats = useMemo(
    () => computeOrderStats(yesterdayOrders),
    [yesterdayOrders]
  );
  const dayChanges = useMemo(() => {
    if (loading || yesterdayLoading || yesterdayError) return null;
    return {
      totalEarnings: getDayChange(todayStats.totalEarnings, yesterdayStats.totalEarnings),
      totalOrders: getDayChange(todayStats.totalOrders, yesterdayStats.totalOrders),
      totalDishesOrdered: getDayChange(
        todayStats.totalDishesOrdered,
        yesterdayStats.totalDishesOrdered
      ),
      totalCash: getDayChange(todayStats.totalCash, yesterdayStats.totalCash),
      totalBanking: getDayChange(todayStats.totalBanking, yesterdayStats.totalBanking),
      totalDiscount: getDayChange(todayStats.totalDiscount, yesterdayStats.totalDiscount),
    };
  }, [loading, yesterdayLoading, yesterdayError, todayStats, yesterdayStats]);

  return (
    <section className="bg-surface-raised pb-20 flex flex-col h-auto lg:flex-row gap-3">
      {/* Left Div */}
      <div className="flex-1 lg:flex-[3]">
        <HomeHeader />
        <div className="flex flex-col sm:flex-row items-stretch w-full gap-3 px-4 sm:px-8 mt-4">
          <MiniCard
            title="Total Earnings"
            icon={<BsCashCoin />}
            number={loading ? "..." : todayStats.totalEarnings}
            change={dayChanges?.totalEarnings}
          />
          <MiniCard
            title="Total Orders"
            icon={<GrInProgress />}
            number={loading ? "..." : todayStats.totalOrders}
            change={dayChanges?.totalOrders}
          />
          <MiniCard
            title="In Progress"
            icon={<MdAccessTime />}
            number={loading ? "..." : formatVND(todayStats.totalInProgressValue)}
          />
          <MiniCard
            title="Dishes Ordered"
            icon={<MdRestaurantMenu />}
            number={loading ? "..." : todayStats.totalDishesOrdered}
            change={dayChanges?.totalDishesOrdered}
          />
        </div>
        
        {/* Payment Method Cards */}
        <div className="flex flex-col sm:flex-row items-stretch w-full gap-3 px-4 sm:px-8 mt-4">
          <MiniCard
            title="Total Cash"
            icon={<MdMoney />}
            number={loading ? "..." : formatVND(todayStats.totalCash)}
            change={dayChanges?.totalCash}
          />
          <MiniCard
            title="Total Banking"
            icon={<MdAccountBalance />}
            number={loading ? "..." : formatVND(todayStats.totalBanking)}
            change={dayChanges?.totalBanking}
          />
          <MiniCard
            title="Total Discount"
            icon={<MdLocalOffer />}
            number={loading ? "..." : formatVND(todayStats.totalDiscount)}
            change={dayChanges?.totalDiscount}
          />
        </div>

        <div className="px-4 sm:px-8 mt-3">
          <div className="bg-surface-input rounded-lg p-4 border border-line">
            <div className="flex items-center gap-2 mb-3">
              <MdLocalOffer className="text-green-400" size={18} />
              <h2 className="text-content text-sm font-semibold">
                Discount summary
              </h2>
              <span className="text-xs text-content-muted bg-line px-2 py-0.5 rounded-full ml-auto">
                {loading
                  ? "..."
                  : `${todayStats.discountedOrders} order${todayStats.discountedOrders === 1 ? "" : "s"}`}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-surface-raised rounded-lg p-3 border border-line">
                <p className="text-xs text-content-muted">Promotions</p>
                <p className="text-green-400 font-bold text-base mt-1">
                  {loading ? "..." : formatVND(todayStats.totalPromotionDiscount)}
                </p>
              </div>
              <div className="bg-surface-raised rounded-lg p-3 border border-line">
                <p className="text-xs text-content-muted">Rewards</p>
                <p className="text-green-400 font-bold text-base mt-1">
                  {loading ? "..." : formatVND(todayStats.totalRewardDiscount)}
                </p>
              </div>
              <div className="bg-surface-raised rounded-lg p-3 border border-line">
                <p className="text-xs text-content-muted">Total given</p>
                <p className="text-content font-bold text-base mt-1">
                  {loading ? "..." : formatVND(todayStats.totalDiscount)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Third Party Vendor Income Breakdown */}
        <div className="px-4 sm:px-8 mt-6">
          <div className="bg-surface-input rounded-lg p-6 border border-line">
            <div className="flex items-center gap-2 mb-4">
              <MdStore className="text-brand" size={20} />
              <h2 className="text-content text-lg font-semibold">
                Income by Platform
              </h2>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Direct Orders */}
              <div className="bg-surface-raised rounded-lg p-4 border border-line">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <MdStorefront className="text-green-400" size={18} />
                    <span className="text-content font-medium text-sm">Direct</span>
                  </div>
                  <span className="text-xs text-content-muted bg-line px-2 py-1 rounded-full">
                    {loading ? "..." : `${todayStats.vendorBreakdown[VENDOR.NONE].orders} orders`}
                  </span>
                </div>
                <div className="text-green-400 font-bold text-lg">
                  {loading ? "..." : formatVND(todayStats.vendorBreakdown[VENDOR.NONE].earnings)}
                </div>
                <div className="text-xs text-content-muted mt-1">
                  Restaurant orders
                </div>
              </div>

              {/* Shopee Orders */}
              <div className="bg-surface-raised rounded-lg p-4 border border-line">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <MdStore className="text-orange-400" size={18} />
                    <span className="text-content font-medium text-sm">Shopee</span>
                  </div>
                  <span className="text-xs text-content-muted bg-line px-2 py-1 rounded-full">
                    {loading ? "..." : `${todayStats.vendorBreakdown[VENDOR.SHOPEE].orders} orders`}
                  </span>
                </div>
                <div className="text-orange-400 font-bold text-lg">
                  {loading ? "..." : formatVND(todayStats.vendorBreakdown[VENDOR.SHOPEE].earnings)}
                </div>
                <div className="text-xs text-content-muted mt-1">
                  Shopee Food delivery
                </div>
              </div>

              {/* Grab Orders */}
              <div className="bg-surface-raised rounded-lg p-4 border border-line">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <MdStore className="text-blue-400" size={18} />
                    <span className="text-content font-medium text-sm">Grab</span>
                  </div>
                  <span className="text-xs text-content-muted bg-line px-2 py-1 rounded-full">
                    {loading ? "..." : `${todayStats.vendorBreakdown[VENDOR.GRAB].orders} orders`}
                  </span>
                </div>
                <div className="text-blue-400 font-bold text-lg">
                  {loading ? "..." : formatVND(todayStats.vendorBreakdown[VENDOR.GRAB].earnings)}
                </div>
                <div className="text-xs text-content-muted mt-1">
                  Grab Food delivery
                </div>
              </div>

              {/* BeFood Orders */}
              <div className="bg-surface-raised rounded-lg p-4 border border-line">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <MdStore className="text-purple-400" size={18} />
                    <span className="text-content font-medium text-sm">BeFood</span>
                  </div>
                  <span className="text-xs text-content-muted bg-line px-2 py-1 rounded-full">
                    {loading ? "..." : `${todayStats.vendorBreakdown[VENDOR.BE_FOOD].orders} orders`}
                  </span>
                </div>
                <div className="text-purple-400 font-bold text-lg">
                  {loading ? "..." : formatVND(todayStats.vendorBreakdown[VENDOR.BE_FOOD].earnings)}
                </div>
                <div className="text-xs text-content-muted mt-1">
                  BeFood delivery
                </div>
              </div>

              {/* XanhSM Orders */}
              <div className="bg-surface-raised rounded-lg p-4 border border-line">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <MdStore className="text-teal-400" size={18} />
                    <span className="text-content font-medium text-sm">XanhSM</span>
                  </div>
                  <span className="text-xs text-content-muted bg-line px-2 py-1 rounded-full">
                    {loading ? "..." : `${todayStats.vendorBreakdown[VENDOR.XANH_SM].orders} orders`}
                  </span>
                </div>
                <div className="text-teal-400 font-bold text-lg">
                  {loading ? "..." : formatVND(todayStats.vendorBreakdown[VENDOR.XANH_SM].earnings)}
                </div>
                <div className="text-xs text-content-muted mt-1">
                  XanhSM delivery
                </div>
              </div>
            </div>

            {/* Summary */}
            <div className="mt-4 pt-4 border-t border-line">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm">
                <span className="text-content-muted">Platform Distribution:</span>
                <div className="flex flex-wrap items-center gap-2 sm:gap-4">
                  <span className="text-green-400">
                    Direct: {loading ? "..." : `${((todayStats.vendorBreakdown[VENDOR.NONE].earnings / todayStats.totalEarnings) * 100 || 0).toFixed(1)}%`}
                  </span>
                  <span className="text-orange-400">
                    Shopee: {loading ? "..." : `${((todayStats.vendorBreakdown[VENDOR.SHOPEE].earnings / todayStats.totalEarnings) * 100 || 0).toFixed(1)}%`}
                  </span>
                  <span className="text-blue-400">
                    Grab: {loading ? "..." : `${((todayStats.vendorBreakdown[VENDOR.GRAB].earnings / todayStats.totalEarnings) * 100 || 0).toFixed(1)}%`}
                  </span>
                  <span className="text-purple-400">
                    BeFood: {loading ? "..." : `${((todayStats.vendorBreakdown[VENDOR.BE_FOOD].earnings / todayStats.totalEarnings) * 100 || 0).toFixed(1)}%`}
                  </span>
                  <span className="text-teal-400">
                    XanhSM: {loading ? "..." : `${((todayStats.vendorBreakdown[VENDOR.XANH_SM].earnings / todayStats.totalEarnings) * 100 || 0).toFixed(1)}%`}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Low Stock Alert */}
        {sortedLowStock.length > 0 && (
          <div className="px-4 sm:px-8 mt-6">
            <div
              role={v2UiEnabled ? "button" : undefined}
              tabIndex={v2UiEnabled ? 0 : undefined}
              onClick={v2UiEnabled ? () => navigate(ROUTES.STORAGE) : undefined}
              onKeyDown={
                v2UiEnabled
                  ? (event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        navigate(ROUTES.STORAGE);
                      }
                    }
                  : undefined
              }
              className={`bg-surface-input rounded-lg p-6 border border-red-900/40 ${
                v2UiEnabled
                  ? "cursor-pointer transition-colors hover:border-red-700/60 hover:bg-surface-hover active:scale-[0.99]"
                  : ""
              }`}
            >
              <div className="flex items-center gap-2 mb-4">
                <MdWarning className="text-red-400" size={20} />
                <h2 className="text-content text-lg font-semibold">
                  Low Stock Alert
                </h2>
                <span className="text-xs text-red-300 bg-red-900/30 px-2 py-0.5 rounded-full ml-auto">
                  {lowStockItems.length} item{lowStockItems.length > 1 ? "s" : ""} below minimum
                </span>
              </div>
              {v2UiEnabled ? (
                <p className="mb-4 text-xs text-content-muted">Tap to open storage</p>
              ) : null}

              <div className="space-y-3 max-h-[400px] overflow-y-auto scrollbar-hide">
                {sortedLowStock.map((item) => {
                  const ratio = item.minStock > 0 ? item.currentStock / item.minStock : 0;
                  const isOutOfStock = item.currentStock === 0;
                  const pctWidth = Math.min(ratio * 100, 100);

                  return (
                    <div
                      key={item._id}
                      className={`flex items-center gap-4 p-3 rounded-lg border ${
                        isOutOfStock
                          ? "bg-red-950/30 border-red-800/50"
                          : "bg-yellow-950/20 border-yellow-800/30"
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-content font-medium text-sm truncate">
                            {item.name}
                          </span>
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
                                isOutOfStock
                                  ? "bg-red-500"
                                  : ratio <= 0.5
                                  ? "bg-red-400"
                                  : "bg-yellow-400"
                              }`}
                              style={{ width: `${pctWidth}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`text-sm font-bold ${
                            isOutOfStock ? "text-red-400" : "text-yellow-400"
                          }`}
                        >
                          {item.currentStock}
                        </span>
                        <span className="text-xs text-content-muted">
                          {" "}/ {item.minStock} {item.unit}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <RecentOrders />
      </div>
    </section>
  );
};

export default Home;
