import type { ReactElement } from "react";
import {
  CustomerTrafficChart,
  PaymentMethodChart,
  RevenueByCategoryChart,
  RevenueByDayOfWeekChart,
  RevenueTrendChart,
  SalesHeatmapChart,
  TopDishesChart,
  VendorOrdersChart,
  VendorPerformanceChart,
  VendorRevenueChart,
  VendorTrendChart,
  WeeklyHeatmapChart,
} from "@/features/dashboard/charts";
import type { Order } from "@/types/order";

interface MetricsChartsProps {
  orders: Order[];
  dateFilter: string;
}

/** Revenue, sales-performance and vendor charts of the metrics dashboard. */
export const MetricsCharts = ({ orders, dateFilter }: MetricsChartsProps): ReactElement => (
  <div className="mt-8 sm:mt-10 lg:mt-12">
    <div className="mb-6 sm:mb-8">
      <h2 className="font-semibold text-content text-lg sm:text-xl mb-1 sm:mb-2">Revenue & Financial Analytics</h2>
      <p className="text-xs sm:text-sm text-content-muted">
        Track revenue trends and financial performance across different categories
      </p>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8">
      <RevenueTrendChart orders={orders} dateRange={dateFilter} />
      <RevenueByCategoryChart orders={orders} />
    </div>

    <div className="mb-6 sm:mb-8">
      <RevenueByDayOfWeekChart orders={orders} dateRange={dateFilter} />
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 mb-8 sm:mb-10 lg:mb-12">
      <PaymentMethodChart orders={orders} />
      <div className="lg:col-span-2">
        <TopDishesChart orders={orders} />
      </div>
    </div>

    <div className="mb-6 sm:mb-8">
      <h2 className="font-semibold text-content text-lg sm:text-xl mb-1 sm:mb-2">Sales Performance & Customer Analytics</h2>
      <p className="text-xs sm:text-sm text-content-muted">Analyze sales patterns and customer traffic throughout the day</p>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8">
      <SalesHeatmapChart orders={orders} />
      <CustomerTrafficChart orders={orders} />
    </div>

    <div className="mb-6 sm:mb-8">
      <WeeklyHeatmapChart orders={orders} />
    </div>

    <div className="mt-8 sm:mt-10 lg:mt-12 mb-6 sm:mb-8">
      <h2 className="font-semibold text-content text-lg sm:text-xl mb-1 sm:mb-2">Platform & Vendor Analytics</h2>
      <p className="text-xs sm:text-sm text-content-muted">
        Analyze performance across different delivery platforms and direct orders
      </p>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8">
      <VendorRevenueChart orders={orders} />
      <VendorOrdersChart orders={orders} />
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8">
      <VendorTrendChart orders={orders} />
      <VendorPerformanceChart orders={orders} />
    </div>
  </div>
);
