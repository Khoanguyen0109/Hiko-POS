import { useMemo } from "react";
import { BRAND_PRIMARY } from "@/constants/colors";
import { ORDER_STATUS, PAYMENT_METHOD, VENDOR } from "@/constants/order";
import {
  useGetCategoriesQuery,
  useGetDishesQuery,
  useGetOrdersQuery,
  useGetSpendingAnalyticsQuery,
} from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { getDateRangeByPeriod, getVietnamToday } from "@/shared/lib/date";
import { formatVND } from "@/shared/lib/money";
import type { Category } from "@/types/category";
import type { Dish } from "@/types/dish";
import type { Order } from "@/types/order";
import type { SpendingAnalytics } from "@/types/spending";

const CATEGORY_CARD_COLORS = [
  BRAND_PRIMARY,
  "#025cca",
  "#02ca3a",
  "#be3e3f",
  "#5b45b0",
  "#285430",
  "#735f32",
  "#7f167f",
  "#ff6b6b",
  "#4ecdc4",
];

interface QueryResult {
  data?: unknown;
  isLoading: boolean;
}

export interface MetricsFilter {
  dateFilter: string;
  customDateRange: { startDate: string; endDate: string };
}

/** One stat card shown in the metrics dashboard. */
export interface MetricCard {
  title: string;
  value: string;
  percentage: string;
  color: string;
  isIncrease: boolean;
}

/** A ref that an endpoint may return populated, with the dish's category. */
type PopulatedDishRef = {
  _id: string;
  category?: string | { _id?: string; name?: string } | null;
};

const asRef = (value: unknown): PopulatedDishRef | undefined => {
  if (typeof value === "object" && value !== null) return value as PopulatedDishRef;
  return undefined;
};

const resolveCategoryName = (item: Order["items"][number], dishes: Dish[], categories: Category[]): string => {
  if (item.category) return item.category;

  const dishRef = asRef(item.dishId);
  if (dishRef?.category) {
    return typeof dishRef.category === "object" ? (dishRef.category.name ?? "Unknown") : dishRef.category;
  }

  const dishId = dishRef?._id ?? (typeof item.dishId === "string" ? item.dishId : undefined);
  const dish = dishes.find((candidate) => candidate._id === dishId);
  if (dish?.category) {
    const catId = typeof dish.category === "object" ? dish.category._id : dish.category;
    return categories.find((category) => category._id === catId)?.name ?? "Unknown";
  }

  return "Unknown";
};

/** The number of days covered by a date filter, for an average-per-day figure. */
const daysInPeriod = (dateFilter: string, customDateRange: MetricsFilter["customDateRange"]): number => {
  switch (dateFilter) {
    case "today":
      return 1;
    case "week":
      return 7;
    case "month":
      return 30;
    case "custom": {
      if (customDateRange.startDate && customDateRange.endDate) {
        const diff = new Date(customDateRange.endDate).getTime() - new Date(customDateRange.startDate).getTime();
        const days = Math.ceil(diff / (1000 * 3600 * 24)) + 1;
        return days > 0 ? days : 1;
      }
      return 1;
    }
    default:
      return 1;
  }
};

/** The date range a filter asks for: today's requests match the backend's day boundary, in Vietnam time. */
const dateRangeFor = (dateFilter: string, customDateRange: MetricsFilter["customDateRange"]): { startDate: string; endDate: string } => {
  const today = getVietnamToday();
  switch (dateFilter) {
    case "week": {
      const { start } = getDateRangeByPeriod("thisWeek");
      return { startDate: start, endDate: today };
    }
    case "month": {
      const { start } = getDateRangeByPeriod("thisMonth");
      return { startDate: start, endDate: today };
    }
    case "custom":
      if (customDateRange.startDate && customDateRange.endDate) {
        return { startDate: customDateRange.startDate, endDate: customDateRange.endDate };
      }
      return { startDate: today, endDate: today };
    default:
      return { startDate: today, endDate: today };
  }
};

/** Label shown next to "Showing data for:". */
export const dateFilterLabel = (dateFilter: string, customDateRange: MetricsFilter["customDateRange"]): string => {
  switch (dateFilter) {
    case "today":
      return "Today";
    case "week":
      return "This Week";
    case "month":
      return "This Month";
    case "custom":
      if (customDateRange.startDate && customDateRange.endDate) {
        return `${customDateRange.startDate} to ${customDateRange.endDate}`;
      }
      return "Custom Range";
    default:
      return "Today";
  }
};

export interface MetricsData {
  isLoading: boolean;
  orders: Order[];
  dishes: Dish[];
  categories: Category[];
  spendingData: SpendingAnalytics | undefined;
  metricsData: MetricCard[];
  itemsData: MetricCard[];
  dishesSoldByCategory: MetricCard[];
}

/** The requests and derived numbers of the overall metrics dashboard. */
export const useMetricsData = ({ dateFilter, customDateRange }: MetricsFilter): MetricsData => {
  const { startDate, endDate } = useMemo(
    () => dateRangeFor(dateFilter, customDateRange),
    [dateFilter, customDateRange]
  );

  const { data: ordersResult, isLoading: ordersLoading } = useGetOrdersQuery({ startDate, endDate }) as QueryResult;
  const { data: dishesResult, isLoading: dishesLoading } = useGetDishesQuery(undefined) as QueryResult;
  const { data: categoriesResult, isLoading: categoriesLoading } = useGetCategoriesQuery(undefined) as QueryResult;
  const { data: spendingData, isLoading: spendingLoading } = useGetSpendingAnalyticsQuery({ startDate, endDate }) as {
    data: SpendingAnalytics | undefined;
    isLoading: boolean;
  };

  const orders = unwrapList(ordersResult) as Order[];
  const dishes = unwrapList(dishesResult) as Dish[];
  const categories = unwrapList(categoriesResult) as Category[];

  const periodDays = useMemo(() => daysInPeriod(dateFilter, customDateRange), [dateFilter, customDateRange]);

  const metricsData = useMemo<MetricCard[]>(() => {
    const completedOrders = orders.filter((order) => order.orderStatus === ORDER_STATUS.COMPLETED);
    const totalRevenue = completedOrders.reduce((sum, order) => sum + (order.bills?.totalWithTax ?? 0), 0);
    const averageRevenue = periodDays > 0 ? totalRevenue / periodDays : 0;

    const totalSpending = spendingData?.summary?.totalAmount ?? 0;
    const spendingCount = spendingData?.summary?.count ?? 0;
    const profit = totalRevenue - totalSpending;
    const profitMargin = totalRevenue > 0 ? ((profit / totalRevenue) * 100).toFixed(1) : "0";

    let totalDishesSold = 0;
    orders.forEach((order) => {
      order.items?.forEach((item) => {
        totalDishesSold += item.quantity ?? 0;
      });
    });

    const totalOrdersCount = orders.length;
    const avgDishesPerOrder = totalOrdersCount > 0 ? (totalDishesSold / totalOrdersCount).toFixed(1) : "0";

    const cashRevenue = completedOrders
      .filter((order) => order.paymentMethod === PAYMENT_METHOD.CASH)
      .reduce((sum, order) => sum + (order.bills?.totalWithTax ?? 0), 0);
    const bankingRevenue = completedOrders
      .filter((order) => order.paymentMethod === PAYMENT_METHOD.BANKING)
      .reduce((sum, order) => sum + (order.bills?.totalWithTax ?? 0), 0);
    const thirdPartyVendorRevenue = completedOrders
      .filter((order) => order.thirdPartyVendor && order.thirdPartyVendor !== VENDOR.NONE)
      .reduce((sum, order) => sum + (order.bills?.totalWithTax ?? 0), 0);

    const cashPercentage = totalRevenue > 0 ? ((cashRevenue / totalRevenue) * 100).toFixed(1) : "0";
    const bankingPercentage = totalRevenue > 0 ? ((bankingRevenue / totalRevenue) * 100).toFixed(1) : "0";
    const vendorPercentage = totalRevenue > 0 ? ((thirdPartyVendorRevenue / totalRevenue) * 100).toFixed(1) : "0";

    return [
      { title: "Revenue", value: formatVND(totalRevenue), percentage: "12%", color: "#025cca", isIncrease: true },
      {
        title: "Avg Daily Revenue",
        value: formatVND(averageRevenue),
        percentage: `${periodDays} day${periodDays !== 1 ? "s" : ""}`,
        color: "#10B981",
        isIncrease: true,
      },
      {
        title: "Total Spending",
        value: formatVND(totalSpending),
        percentage: spendingCount > 0 ? "8%" : "0%",
        color: "#EF4444",
        isIncrease: false,
      },
      {
        title: "Net Profit",
        value: formatVND(profit),
        percentage: `${profitMargin}%`,
        color: profit >= 0 ? "#02ca3a" : "#be3e3f",
        isIncrease: profit >= 0,
      },
      { title: "Total Orders", value: orders.length.toString(), percentage: "16%", color: BRAND_PRIMARY, isIncrease: true },
      { title: "Total Dishes Sold", value: totalDishesSold.toString(), percentage: "8%", color: "#1e5a8e", isIncrease: true },
      { title: "Avg Dishes/Order", value: avgDishesPerOrder.toString(), percentage: "items", color: "#8b5cf6", isIncrease: true },
      { title: "Cash Revenue", value: formatVND(cashRevenue), percentage: `${cashPercentage}%`, color: "#10B981", isIncrease: true },
      {
        title: "Banking Revenue",
        value: formatVND(bankingRevenue),
        percentage: `${bankingPercentage}%`,
        color: "#8B5CF6",
        isIncrease: true,
      },
      {
        title: "3rd Party Vendors",
        value: formatVND(thirdPartyVendorRevenue),
        percentage: `${vendorPercentage}%`,
        color: "#F59E0B",
        isIncrease: true,
      },
    ];
  }, [orders, spendingData, periodDays]);

  const itemsData = useMemo<MetricCard[]>(() => {
    const activeCategories = categories.filter((category) => category.isActive);
    const availableDishes = dishes.filter((dish) => dish.isAvailable);
    const totalSpendingRecords = spendingData?.summary?.count ?? 0;
    const avgSpendingAmount = spendingData?.summary?.avgAmount ?? 0;

    return [
      { title: "Active Categories", value: activeCategories.length.toString(), percentage: "12%", color: "#5b45b0", isIncrease: false },
      { title: "Available Dishes", value: availableDishes.length.toString(), percentage: "5%", color: "#285430", isIncrease: true },
      { title: "Spending Records", value: totalSpendingRecords.toString(), percentage: "8%", color: "#735f32", isIncrease: true },
      { title: "Avg Spending", value: formatVND(avgSpendingAmount), percentage: "15%", color: "#7f167f", isIncrease: true },
    ];
  }, [dishes, categories, spendingData]);

  const dishesSoldByCategory = useMemo<MetricCard[]>(() => {
    const completedOrders = orders.filter((order) => order.orderStatus === ORDER_STATUS.COMPLETED);
    const categoryTotals: Record<string, number> = {};

    completedOrders.forEach((order) => {
      order.items?.forEach((item) => {
        const categoryName = resolveCategoryName(item, dishes, categories);
        categoryTotals[categoryName] = (categoryTotals[categoryName] ?? 0) + (item.quantity ?? 0);
      });
    });

    const totalSold = Object.values(categoryTotals).reduce((sum, qty) => sum + qty, 0);

    return Object.entries(categoryTotals)
      .sort(([, a], [, b]) => b - a)
      .map(([name, quantity], index) => {
        const category = categories.find((candidate) => candidate.name === name);
        return {
          title: name,
          value: quantity.toString(),
          percentage: totalSold > 0 ? `${((quantity / totalSold) * 100).toFixed(1)}%` : "0%",
          color: category?.color ?? CATEGORY_CARD_COLORS[index % CATEGORY_CARD_COLORS.length],
          isIncrease: true,
        };
      });
  }, [orders, categories, dishes]);

  return {
    isLoading: ordersLoading || dishesLoading || categoriesLoading || spendingLoading,
    orders,
    dishes,
    categories,
    spendingData,
    metricsData,
    itemsData,
    dishesSoldByCategory,
  };
};
