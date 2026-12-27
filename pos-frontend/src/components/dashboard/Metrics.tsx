import type { ReactElement } from "react";
import LoadingState from "@/components/shared/LoadingState";
import { DishPerformancePanel } from "./DishPerformancePanel";
import { MetricsCharts } from "./MetricsCharts";
import { MetricsOverview } from "./MetricsOverview";
import { MetricsSpendingPanel } from "./MetricsSpendingPanel";
import { dateFilterLabel, useMetricsData } from "./useMetricsData";

interface MetricsProps {
  dateFilter?: string;
  customDateRange?: { startDate: string; endDate: string };
}

/** The "Metrics" tab of the admin dashboard: overall performance, charts and dish/spending analytics. */
const Metrics = ({
  dateFilter = "today",
  customDateRange = { startDate: "", endDate: "" },
}: MetricsProps): ReactElement => {
  const { isLoading, orders, dishes, categories, spendingData, metricsData, itemsData, dishesSoldByCategory } =
    useMetricsData({ dateFilter, customDateRange });

  if (isLoading) {
    return (
      <div className="container mx-auto px-6 py-2 md:px-4">
        <LoadingState message="Loading metrics..." />
      </div>
    );
  }

  return (
    <div className="container mx-auto py-2 px-4 sm:px-6">
      <MetricsOverview
        dateFilterLabel={dateFilterLabel(dateFilter, customDateRange)}
        metricsData={metricsData}
        itemsData={itemsData}
        dishesSoldByCategory={dishesSoldByCategory}
      />

      <MetricsCharts orders={orders} dateFilter={dateFilter} />

      <DishPerformancePanel orders={orders} dishes={dishes} categories={categories} />

      {spendingData && <MetricsSpendingPanel spendingData={spendingData} />}
    </div>
  );
};

export default Metrics;
