import type { ReactElement } from "react";
import type { MetricCard } from "./useMetricsData";

interface MetricsOverviewProps {
  dateFilterLabel: string;
  metricsData: MetricCard[];
  itemsData: MetricCard[];
  dishesSoldByCategory: MetricCard[];
}

const TrendArrow = ({ isIncrease, color }: { isIncrease: boolean; color: string }): ReactElement => (
  <svg className="w-3 h-3" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="4" fill="none" style={{ color }}>
    <path d={isIncrease ? "M5 15l7-7 7 7" : "M19 9l-7 7-7-7"} />
  </svg>
);

/** The top stat cards, the restaurant overview cards and the dishes-sold-by-category grid. */
export const MetricsOverview = ({
  dateFilterLabel: label,
  metricsData,
  itemsData,
  dishesSoldByCategory,
}: MetricsOverviewProps): ReactElement => (
  <>
    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 sm:gap-0">
      <div>
        <h2 className="font-semibold text-content text-lg sm:text-xl">Overall Performance</h2>
        <p className="text-xs sm:text-sm text-content-muted">
          Real-time analytics and performance metrics for your restaurant
        </p>
      </div>
      <div className="hidden sm:block bg-surface-input px-3 sm:px-4 py-2 rounded-lg border border-line">
        <div className="flex items-center gap-2">
          <span className="text-content-muted text-xs sm:text-sm">Showing data for:</span>
          <span className="text-brand font-semibold text-xs sm:text-sm">{label}</span>
        </div>
      </div>
      <div className="sm:hidden">
        <span className="inline-block bg-brand text-content px-3 py-1 rounded-full text-xs font-semibold">
          {label}
        </span>
      </div>
    </div>

    <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {metricsData.map((metric, index) => (
        <div key={index} className="shadow-sm rounded-lg p-4" style={{ backgroundColor: metric.color }}>
          <div className="flex justify-between items-center">
            <p className="font-medium text-xs text-content">{metric.title}</p>
            <div className="flex items-center gap-1">
              <TrendArrow isIncrease={metric.isIncrease} color={metric.isIncrease ? "#f5f5f5" : "red"} />
              <p className="font-medium text-xs" style={{ color: metric.isIncrease ? "#f5f5f5" : "red" }}>
                {metric.percentage}
              </p>
            </div>
          </div>
          <p className="mt-1 font-semibold text-2xl text-content">{metric.value}</p>
        </div>
      ))}
    </div>

    <div className="mt-8 sm:mt-10 lg:mt-12">
      <div className="mb-4 sm:mb-6">
        <h2 className="font-semibold text-content text-lg sm:text-xl">Restaurant Overview</h2>
        <p className="text-xs sm:text-sm text-content-muted">
          Current status of categories, dishes, and operational metrics
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {itemsData.map((item, index) => (
          <div key={index} className="shadow-sm rounded-lg p-3 sm:p-4" style={{ backgroundColor: item.color }}>
            <div className="flex justify-between items-start">
              <p className="font-medium text-xs text-content leading-tight pr-1">{item.title}</p>
              <div className="flex items-center gap-0.5 sm:gap-1 flex-shrink-0">
                <svg className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-white" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="4" fill="none">
                  <path d="M5 15l7-7 7 7" />
                </svg>
                <p className="font-medium text-[10px] sm:text-xs text-content">{item.percentage}</p>
              </div>
            </div>
            <p className="mt-1.5 sm:mt-2 font-semibold text-xl sm:text-2xl text-content">{item.value}</p>
          </div>
        ))}
      </div>
    </div>

    <div className="mt-8 sm:mt-10 lg:mt-12">
      <div className="mb-4 sm:mb-6">
        <h2 className="font-semibold text-content text-lg sm:text-xl">Dishes Sold by Category</h2>
        <p className="text-xs sm:text-sm text-content-muted">
          Total dishes sold per menu category for {label.toLowerCase()}
        </p>
      </div>

      {dishesSoldByCategory.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {dishesSoldByCategory.map((category) => (
            <div key={category.title} className="shadow-sm rounded-lg p-3 sm:p-4" style={{ backgroundColor: category.color }}>
              <div className="flex justify-between items-start gap-2">
                <p className="font-medium text-xs text-content leading-tight truncate" title={category.title}>
                  {category.title}
                </p>
                <p className="font-medium text-[10px] sm:text-xs text-content flex-shrink-0">{category.percentage}</p>
              </div>
              <p className="mt-1.5 sm:mt-2 font-semibold text-xl sm:text-2xl text-content">{category.value}</p>
              <p className="text-[10px] sm:text-xs text-content/80 mt-1">dishes sold</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-surface-input rounded-lg p-6 border border-line text-center">
          <p className="text-content-muted text-sm">No dish sales recorded for this period</p>
        </div>
      )}
    </div>
  </>
);
