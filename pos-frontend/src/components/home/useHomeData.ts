import { useMemo } from "react";
import { useGetLowStockItemsQuery, useGetOrdersQuery } from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { ORDER_STATUS, PAYMENT_METHOD, VENDOR } from "@/constants/order";
import type { Vendor } from "@/constants/order";
import { getDateRangeByPeriod, getVietnamToday } from "@/shared/lib/date";
import { getOrderRewardDiscount } from "@/utils/orderBills";
import type { Order } from "@/types/order";
import type { StorageItem } from "@/types/storage";

interface QueryError {
  data?: string;
}

interface QueryResult {
  data?: unknown;
  isLoading: boolean;
  isError: boolean;
  error?: QueryError;
}

export interface VendorStat {
  earnings: number;
  orders: number;
}

export interface OrderStats {
  totalEarnings: number;
  totalOrders: number;
  completedOrders: number;
  inProgressOrders: number;
  totalInProgressValue: number;
  totalDishesOrdered: number;
  totalCash: number;
  totalBanking: number;
  vendorBreakdown: Record<Vendor, VendorStat>;
  totalPromotionDiscount: number;
  totalRewardDiscount: number;
  totalDiscount: number;
  discountedOrders: number;
}

const EMPTY_VENDOR_BREAKDOWN: Record<Vendor, VendorStat> = {
  [VENDOR.NONE]: { earnings: 0, orders: 0 },
  [VENDOR.SHOPEE]: { earnings: 0, orders: 0 },
  [VENDOR.GRAB]: { earnings: 0, orders: 0 },
  [VENDOR.BE_FOOD]: { earnings: 0, orders: 0 },
  [VENDOR.XANH_SM]: { earnings: 0, orders: 0 },
};

const EMPTY_ORDER_STATS: OrderStats = {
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

const computeOrderStats = (orders: Order[]): OrderStats => {
  if (!orders || orders.length === 0) return EMPTY_ORDER_STATS;

  const completedOrders = orders.filter((order) => order.orderStatus === ORDER_STATUS.COMPLETED);
  const inProgressOrders = orders.filter((order) => order.orderStatus === ORDER_STATUS.PROGRESS);

  const totalInProgressValue = inProgressOrders.reduce((sum, order) => sum + (order.bills?.totalWithTax ?? 0), 0);
  const totalEarnings = completedOrders.reduce((sum, order) => sum + (order.bills?.totalWithTax ?? 0), 0);
  const totalCash = completedOrders
    .filter((order) => order.paymentMethod === PAYMENT_METHOD.CASH)
    .reduce((sum, order) => sum + (order.bills?.totalWithTax ?? 0), 0);
  const totalBanking = completedOrders
    .filter(
      (order) =>
        order.paymentMethod === PAYMENT_METHOD.BANKING &&
        (order.thirdPartyVendor === VENDOR.NONE || !order.thirdPartyVendor)
    )
    .reduce((sum, order) => sum + (order.bills?.totalWithTax ?? 0), 0);

  const totalDishesOrdered = orders.reduce((sum, order) => {
    if (order.orderStatus === ORDER_STATUS.CANCELLED) return sum;
    if (order.items && Array.isArray(order.items)) {
      return sum + order.items.reduce((itemSum, item) => itemSum + (item.quantity || 0), 0);
    }
    return sum;
  }, 0);

  const vendorBreakdown: Record<Vendor, VendorStat> = {
    [VENDOR.NONE]: { earnings: 0, orders: 0 },
    [VENDOR.SHOPEE]: { earnings: 0, orders: 0 },
    [VENDOR.GRAB]: { earnings: 0, orders: 0 },
    [VENDOR.BE_FOOD]: { earnings: 0, orders: 0 },
    [VENDOR.XANH_SM]: { earnings: 0, orders: 0 },
  };

  completedOrders.forEach((order) => {
    const vendor = order.thirdPartyVendor ?? VENDOR.NONE;
    const earnings = order.bills?.totalWithTax ?? 0;
    if (vendorBreakdown[vendor]) {
      vendorBreakdown[vendor].earnings += earnings;
      vendorBreakdown[vendor].orders += 1;
    }
  });

  const activeOrders = orders.filter((order) => order.orderStatus !== ORDER_STATUS.CANCELLED);
  const totalPromotionDiscount = activeOrders.reduce((sum, order) => sum + (order.bills?.promotionDiscount ?? 0), 0);
  const totalRewardDiscount = activeOrders.reduce((sum, order) => sum + getOrderRewardDiscount(order), 0);
  const discountedOrders = activeOrders.filter((order) => {
    const promotionDiscount = order.bills?.promotionDiscount ?? 0;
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

export interface DayChange {
  text: string;
  direction: "up" | "down" | "flat";
}

const getDayChange = (current: number, previous: number): DayChange | null => {
  if (previous === 0) {
    if (current === 0) return { text: "0.0%", direction: "flat" };
    return null;
  }

  const percent = ((current - previous) / previous) * 100;
  const rounded = Math.round(percent * 10) / 10;
  if (rounded === 0) return { text: "0.0%", direction: "flat" };

  return { text: `${rounded.toFixed(1)}%`, direction: rounded > 0 ? "up" : "down" };
};

export interface DayChanges {
  totalEarnings: DayChange | null;
  totalOrders: DayChange | null;
  totalDishesOrdered: DayChange | null;
  totalCash: DayChange | null;
  totalBanking: DayChange | null;
  totalDiscount: DayChange | null;
}

export interface HomeData {
  loading: boolean;
  todayStats: OrderStats;
  dayChanges: DayChanges | null;
  sortedLowStock: StorageItem[];
  lowStockCount: number;
}

/** The queries and derived numbers of the home dashboard: today's and yesterday's order stats, and low stock. */
export const useHomeData = (): HomeData => {
  const today = getVietnamToday();
  const yesterday = getDateRangeByPeriod("yesterday").start;
  const { data: ordersResult, isLoading: loading } = useGetOrdersQuery({
    startDate: today,
    endDate: today,
  }) as QueryResult;
  const {
    data: yesterdayOrdersResult,
    isLoading: yesterdayLoading,
    isError: yesterdayError,
  } = useGetOrdersQuery({ startDate: yesterday, endDate: yesterday }) as QueryResult;
  const { data: lowStockResult } = useGetLowStockItemsQuery(undefined) as QueryResult;

  const orders = unwrapList(ordersResult) as Order[];
  const yesterdayOrders = unwrapList(yesterdayOrdersResult) as Order[];
  const lowStockItems = unwrapList(lowStockResult) as StorageItem[];

  const sortedLowStock = useMemo(() => {
    if (!lowStockItems || lowStockItems.length === 0) return [];
    return [...lowStockItems].sort(
      (a, b) => a.currentStock / (a.minStock || 1) - b.currentStock / (b.minStock || 1)
    );
  }, [lowStockItems]);

  const todayStats = useMemo(() => computeOrderStats(orders), [orders]);
  const yesterdayStats = useMemo(() => computeOrderStats(yesterdayOrders), [yesterdayOrders]);

  const dayChanges = useMemo<DayChanges | null>(() => {
    if (loading || yesterdayLoading || yesterdayError) return null;
    return {
      totalEarnings: getDayChange(todayStats.totalEarnings, yesterdayStats.totalEarnings),
      totalOrders: getDayChange(todayStats.totalOrders, yesterdayStats.totalOrders),
      totalDishesOrdered: getDayChange(todayStats.totalDishesOrdered, yesterdayStats.totalDishesOrdered),
      totalCash: getDayChange(todayStats.totalCash, yesterdayStats.totalCash),
      totalBanking: getDayChange(todayStats.totalBanking, yesterdayStats.totalBanking),
      totalDiscount: getDayChange(todayStats.totalDiscount, yesterdayStats.totalDiscount),
    };
  }, [loading, yesterdayLoading, yesterdayError, todayStats, yesterdayStats]);

  return {
    loading,
    todayStats,
    dayChanges,
    sortedLowStock,
    lowStockCount: lowStockItems.length,
  };
};
