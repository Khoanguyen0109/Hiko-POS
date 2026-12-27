import { useState } from "react";
import type { ReactElement } from "react";
import { Pie } from "react-chartjs-2";
import { ORDER_STATUS, ORDER_STATUS_LABEL } from "@/constants/order";
import { toOptions } from "@/shared/lib/options";
import { formatVND } from "@/shared/lib/money";
import type { Category } from "@/types/category";
import type { Dish } from "@/types/dish";
import type { Order, OrderItem } from "@/types/order";

interface DishPerformancePanelProps {
  orders: Order[];
  dishes: Dish[];
  categories: Category[];
}

const dishIdOf = (item: OrderItem): string | undefined => {
  const ref = item.dishId;
  if (typeof ref === "object" && ref !== null) return ref._id;
  return typeof ref === "string" ? ref : undefined;
};

/** The category id of an item, from the populated dish or the plain field saved on the order. */
const categoryIdOf = (item: OrderItem): string | undefined => {
  const ref = item.dishId;
  if (typeof ref === "object" && ref !== null && "category" in ref) {
    const category = (ref as { category?: string | { _id?: string } }).category;
    return typeof category === "object" ? category?._id : category;
  }
  return undefined;
};

/** Filters, metric cards and the pie chart for one dish, category or the whole menu. */
export const DishPerformancePanel = ({ orders, dishes, categories }: DishPerformancePanelProps): ReactElement => {
  const [selectedDishId, setSelectedDishId] = useState("all");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("all");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("all");
  const [dishSortBy, setDishSortBy] = useState("quantity");

  const selectedCategoryName = categories.find((category) => category._id === selectedCategoryFilter)?.name;

  const byStatus = (list: Order[]): Order[] =>
    selectedStatusFilter === "all" ? list : list.filter((order) => order.orderStatus === selectedStatusFilter);

  const matchesDishOrCategory = (item: OrderItem): boolean => {
    if (selectedDishId !== "all") return dishIdOf(item) === selectedDishId;
    if (selectedCategoryFilter === "all") return true;
    const categoryId = categoryIdOf(item);
    return categoryId === selectedCategoryFilter || item.category === selectedCategoryName;
  };

  const filteredOrders = byStatus(orders).filter((order) => order.items?.some(matchesDishOrCategory));

  let totalQuantity = 0;
  let totalRevenue = 0;
  filteredOrders.forEach((order) => {
    order.items?.forEach((item) => {
      if (matchesDishOrCategory(item)) {
        totalQuantity += item.quantity ?? 0;
        totalRevenue += item.price ?? 0;
      }
    });
  });
  const orderCount = filteredOrders.length;
  const avgQuantityPerOrder = orderCount > 0 ? (totalQuantity / orderCount).toFixed(1) : "0";

  const chartOrders = byStatus(orders);
  let chartData: { labels: string[]; datasets: { data: number[]; backgroundColor: string[]; borderColor: string; borderWidth: number }[] };

  if (selectedDishId === "all") {
    const dishSales: Record<string, { name: string; quantity: number; revenue: number; orders: Set<string> }> = {};
    chartOrders.forEach((order) => {
      order.items?.forEach((item) => {
        if (selectedCategoryFilter !== "all") {
          const categoryId = categoryIdOf(item);
          if (categoryId !== selectedCategoryFilter && item.category !== selectedCategoryName) return;
        }
        const dishId = dishIdOf(item) ?? item.name;
        if (!dishSales[dishId]) dishSales[dishId] = { name: item.name, quantity: 0, revenue: 0, orders: new Set() };
        dishSales[dishId].quantity += item.quantity ?? 0;
        dishSales[dishId].revenue += item.price ?? 0;
        dishSales[dishId].orders.add(order._id);
      });
    });

    const sorted = Object.values(dishSales).sort((a, b) => {
      switch (dishSortBy) {
        case "revenue":
          return b.revenue - a.revenue;
        case "orders":
          return b.orders.size - a.orders.size;
        case "name":
          return a.name.localeCompare(b.name);
        default:
          return b.quantity - a.quantity;
      }
    });
    const topDishes = sorted.slice(0, 10);

    chartData = {
      labels: topDishes.map((d) => d.name),
      datasets: [
        {
          data: topDishes.map((d) => d.quantity),
          backgroundColor: ["#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899", "#14B8A6", "#F97316", "#6366F1", "#84CC16"],
          borderColor: "#1f1f1f",
          borderWidth: 2,
        },
      ],
    };
  } else {
    const statusCounts: Record<string, number> = {
      [ORDER_STATUS.COMPLETED]: 0,
      [ORDER_STATUS.PENDING]: 0,
      [ORDER_STATUS.PROGRESS]: 0,
      [ORDER_STATUS.READY]: 0,
      [ORDER_STATUS.CANCELLED]: 0,
    };
    chartOrders.forEach((order) => {
      const hasDish = order.items?.some((item) => dishIdOf(item) === selectedDishId);
      if (hasDish) statusCounts[order.orderStatus] = (statusCounts[order.orderStatus] ?? 0) + 1;
    });

    chartData = {
      labels: Object.keys(statusCounts).map((status) => status.charAt(0).toUpperCase() + status.slice(1)),
      datasets: [
        {
          data: Object.values(statusCounts),
          backgroundColor: ["#10B981", "#F59E0B", "#3B82F6", "#8B5CF6", "#EF4444"],
          borderColor: "#1f1f1f",
          borderWidth: 2,
        },
      ],
    };
  }

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: "bottom" as const, labels: { color: "#f5f5f5", padding: 15, font: { size: 12 } } },
      tooltip: {
        backgroundColor: "#1f1f1f",
        titleColor: "#f5f5f5",
        bodyColor: "#f5f5f5",
        borderColor: "#343434",
        borderWidth: 1,
        padding: 12,
        displayColors: true,
        callbacks: {
          label: (context: { label?: string; parsed?: number; dataset: { data: number[] } }): string => {
            const label = context.label ?? "";
            const value = context.parsed ?? 0;
            const total = context.dataset.data.reduce((a, b) => a + b, 0);
            const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : "0";
            return `${label}: ${value} (${percentage}%)`;
          },
        },
      },
    },
  };

  return (
    <div className="mt-8 sm:mt-10 lg:mt-12 mb-6 sm:mb-8">
      <div className="mb-4 sm:mb-6">
        <h2 className="font-semibold text-content text-lg sm:text-xl mb-1 sm:mb-2">Dish Performance Analytics</h2>
        <p className="text-xs sm:text-sm text-content-muted">Analyze individual dish performance and order distribution</p>
      </div>

      <div className="bg-surface-input rounded-lg p-4 border border-line mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div>
            <label className="block text-content-muted text-xs mb-2">Select Dish</label>
            <select
              value={selectedDishId}
              onChange={(e) => setSelectedDishId(e.target.value)}
              className="w-full bg-surface text-content px-3 py-2 rounded-lg border border-line focus:outline-none focus:border-brand transition-colors text-xs sm:text-sm"
            >
              <option value="all">All Dishes</option>
              {dishes.map((dish) => (
                <option key={dish._id} value={dish._id}>
                  {dish.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-content-muted text-xs mb-2">Filter by Category</label>
            <select
              value={selectedCategoryFilter}
              onChange={(e) => setSelectedCategoryFilter(e.target.value)}
              className="w-full bg-surface text-content px-3 py-2 rounded-lg border border-line focus:outline-none focus:border-brand transition-colors text-xs sm:text-sm"
            >
              <option value="all">All Categories</option>
              {categories.filter((category) => category.isActive).map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-content-muted text-xs mb-2">Filter by Status</label>
            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              className="w-full bg-surface text-content px-3 py-2 rounded-lg border border-line focus:outline-none focus:border-brand transition-colors text-xs sm:text-sm"
            >
              <option value="all">All Statuses</option>
              {toOptions(ORDER_STATUS_LABEL).map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-content-muted text-xs mb-2">Sort By</label>
            <select
              value={dishSortBy}
              onChange={(e) => setDishSortBy(e.target.value)}
              className="w-full bg-surface text-content px-3 py-2 rounded-lg border border-line focus:outline-none focus:border-brand transition-colors text-xs sm:text-sm"
            >
              <option value="quantity">Highest Quantity</option>
              <option value="revenue">Highest Revenue</option>
              <option value="orders">Most Orders</option>
              <option value="name">Dish Name (A-Z)</option>
            </select>
          </div>
        </div>

        {(selectedDishId !== "all" || selectedCategoryFilter !== "all" || selectedStatusFilter !== "all") && (
          <div className="mt-3 pt-3 border-t border-line">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-content-muted text-xs">Active Filters:</span>
              {selectedDishId !== "all" && (
                <span className="bg-blue-500/20 text-blue-400 px-2 py-1 rounded-md text-xs border border-blue-500/30">
                  Dish: {dishes.find((d) => d._id === selectedDishId)?.name}
                </span>
              )}
              {selectedCategoryFilter !== "all" && (
                <span className="bg-purple-500/20 text-purple-400 px-2 py-1 rounded-md text-xs border border-purple-500/30">
                  Category: {selectedCategoryName}
                </span>
              )}
              {selectedStatusFilter !== "all" && (
                <span className="bg-green-500/20 text-green-400 px-2 py-1 rounded-md text-xs border border-green-500/30">
                  Status: {selectedStatusFilter.charAt(0).toUpperCase() + selectedStatusFilter.slice(1)}
                </span>
              )}
              <button
                onClick={() => {
                  setSelectedDishId("all");
                  setSelectedCategoryFilter("all");
                  setSelectedStatusFilter("all");
                }}
                className="text-red-400 hover:text-red-300 text-xs underline ml-2"
              >
                Clear All
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-surface-input rounded-lg p-4 sm:p-5 border border-line">
          <div className="flex items-center justify-between mb-3">
            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-500/20 rounded-full flex items-center justify-center">
              <span className="text-blue-400 text-base sm:text-lg">📦</span>
            </div>
            <span className="text-content-muted text-xs">Total</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-bold text-content mb-1">{totalQuantity}</h3>
          <p className="text-content-muted text-xs sm:text-sm">Dishes Sold</p>
        </div>

        <div className="bg-surface-input rounded-lg p-4 sm:p-5 border border-line">
          <div className="flex items-center justify-between mb-3">
            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-green-500/20 rounded-full flex items-center justify-center">
              <span className="text-green-400 text-base sm:text-lg">💰</span>
            </div>
            <span className="text-content-muted text-xs">Revenue</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-bold text-content mb-1">{formatVND(totalRevenue)}</h3>
          <p className="text-content-muted text-xs sm:text-sm">Total Revenue</p>
        </div>

        <div className="bg-surface-input rounded-lg p-4 sm:p-5 border border-line">
          <div className="flex items-center justify-between mb-3">
            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-yellow-500/20 rounded-full flex items-center justify-center">
              <span className="text-yellow-400 text-base sm:text-lg">📋</span>
            </div>
            <span className="text-content-muted text-xs">Orders</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-bold text-content mb-1">{orderCount}</h3>
          <p className="text-content-muted text-xs sm:text-sm">Total Orders</p>
        </div>

        <div className="bg-surface-input rounded-lg p-4 sm:p-5 border border-line">
          <div className="flex items-center justify-between mb-3">
            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-purple-500/20 rounded-full flex items-center justify-center">
              <span className="text-purple-400 text-base sm:text-lg">📊</span>
            </div>
            <span className="text-content-muted text-xs">Average</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-bold text-content mb-1">{avgQuantityPerOrder}</h3>
          <p className="text-content-muted text-xs sm:text-sm">Avg per Order</p>
        </div>
      </div>

      <div className="bg-surface-input rounded-lg p-4 sm:p-6 border border-line">
        <h3 className="text-content font-semibold text-base sm:text-lg mb-4">
          {selectedDishId === "all" ? "Top Dishes Distribution" : "Order Distribution"}
        </h3>
        <div style={{ height: "400px" }}>
          <Pie data={chartData} options={chartOptions} />
        </div>
      </div>
    </div>
  );
};
