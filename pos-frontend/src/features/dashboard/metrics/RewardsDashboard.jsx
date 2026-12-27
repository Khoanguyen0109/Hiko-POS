import { useState } from "react";
import { MdPeople, MdCardGiftcard, MdTrendingUp, MdLocalOffer } from "react-icons/md";
import { useGetRewardAnalyticsQuery } from "@/redux/api/endpoints";
import LoadingState from "@/components/shared/LoadingState";
import EmptyState from "@/components/shared/EmptyState";
import StoreSummariesTable from "./StoreSummariesTable";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import { formatVND } from "@/shared/lib/money";

const PERIODS = [
  { label: "7D", value: "7d" },
  { label: "30D", value: "30d" },
  { label: "90D", value: "90d" },
  { label: "ALL", value: "all" },
];

const RewardsDashboard = () => {
  const { isAdmin: isOrgAdmin } = useAuthRole();
  const [period, setPeriod] = useState("30d");
  const { data: analytics, isLoading: analyticsLoading } = useGetRewardAnalyticsQuery({
    period,
    ...(isOrgAdmin ? { scope: "all" } : {}),
  });

  if (analyticsLoading) {
    return <LoadingState message="Loading rewards analytics…" />;
  }

  if (!analytics) {
    return (
      <EmptyState
        icon={MdCardGiftcard}
        variant="rich"
        title="No analytics data available"
        message="Create reward programs and customers first"
      />
    );
  }

  const {
    totalCustomers = 0,
    rewardsRedeemed = 0,
    retentionRate = null,
    totalDiscountGiven = 0,
    programPerformance = [],
    topCustomers = [],
    storeSummaries = [],
    scope,
  } = analytics;

  return (
    <div className="space-y-4 sm:space-y-6 lg:space-y-8">
      {scope === "all" && (
        <p className="text-sm text-content-muted">All stores · rewards analytics</p>
      )}

      {/* Period selector */}
      <div className="flex gap-2">
        {PERIODS.map((p) => (
          <button
            key={p.value}
            onClick={() => setPeriod(p.value)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              period === p.value
                ? "bg-brand text-content"
                : "bg-surface-input text-content-muted hover:bg-line"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
        <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <MdPeople className="text-xl sm:text-2xl text-brand" />
            <span className="text-content-muted text-xs sm:text-sm">Total</span>
          </div>
          <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-content mb-1">
            {totalCustomers}
          </h3>
          <p className="text-content-muted text-xs sm:text-sm">Customers</p>
        </div>

        <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <MdCardGiftcard className="text-xl sm:text-2xl text-[#10B981]" />
            <span className="text-content-muted text-xs sm:text-sm">Period</span>
          </div>
          <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-content mb-1">
            {rewardsRedeemed}
          </h3>
          <p className="text-content-muted text-xs sm:text-sm">Rewards Redeemed</p>
        </div>

        <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <MdTrendingUp className="text-xl sm:text-2xl text-[#8B5CF6]" />
            <span className="text-content-muted text-xs sm:text-sm">Est.</span>
          </div>
          <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-content mb-1">
            {retentionRate != null ? `${retentionRate}%` : "—"}
          </h3>
          <p className="text-content-muted text-xs sm:text-sm">Retention Rate</p>
        </div>

        <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <MdLocalOffer className="text-xl sm:text-2xl text-[#EF4444]" />
            <span className="text-content-muted text-xs sm:text-sm">Period</span>
          </div>
          <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-content mb-1">
            {formatVND(totalDiscountGiven)}
          </h3>
          <p className="text-content-muted text-xs sm:text-sm">Discount Given</p>
        </div>
      </div>

      {storeSummaries?.length > 0 && (
        <StoreSummariesTable
          title="Rewards Redeemed by Store"
          summaries={storeSummaries}
          columns={[
            { key: "rewardsRedeemed", label: "Redeemed" },
          ]}
        />
      )}

      {/* Program Performance + Top Customers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
        {/* Program Performance */}
        <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
          <h3 className="text-content font-semibold text-base sm:text-lg mb-3 sm:mb-4">
            Program Performance
          </h3>
          {programPerformance.length === 0 ? (
            <p className="text-content-muted text-center py-4 text-sm">
              No program data available
            </p>
          ) : (
            <div className="space-y-3">
              {programPerformance.map((pp) => {
                const rate =
                  pp.unlocked > 0
                    ? Math.round((pp.redeemed / pp.unlocked) * 100)
                    : 0;
                return (
                  <div
                    key={pp.programId || pp.name}
                    className="py-2 border-b border-line last:border-b-0"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-content font-medium text-sm truncate">
                        {pp.name}
                      </p>
                      <span className="text-brand font-bold text-sm ml-2">
                        {rate}%
                      </span>
                    </div>
                    <div className="flex gap-4 text-xs text-content-muted">
                      <span>
                        Unlocked:{" "}
                        <span className="text-content">{pp.unlocked ?? 0}</span>
                      </span>
                      <span>
                        Redeemed:{" "}
                        <span className="text-content">{pp.redeemed ?? 0}</span>
                      </span>
                    </div>
                    {/* Mini bar */}
                    <div className="w-full h-1.5 bg-line rounded-full mt-2 overflow-hidden">
                      <div
                        className="h-full bg-brand rounded-full transition-all"
                        style={{ width: `${Math.min(rate, 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Customers */}
        <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
          <h3 className="text-content font-semibold text-base sm:text-lg mb-3 sm:mb-4">
            Top Customers
          </h3>
          {topCustomers.length === 0 ? (
            <p className="text-content-muted text-center py-4 text-sm">
              No customer data available
            </p>
          ) : (
            <div className="space-y-2">
              {topCustomers.slice(0, 10).map((c, idx) => (
                <div
                  key={c._id || idx}
                  className="flex items-center gap-3 py-2 border-b border-line last:border-b-0"
                >
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                      idx === 0
                        ? "bg-brand text-content"
                        : idx === 1
                          ? "bg-[#9ca3af] text-content"
                          : idx === 2
                            ? "bg-[#cd7f32] text-white"
                            : "bg-surface-raised text-content-muted"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-content text-sm font-medium truncate">
                      {c.name || c.nickname || c.phone || "Unknown"}
                    </p>
                    {c.phone && (
                      <p className="text-content-subtle text-xs">{c.phone}</p>
                    )}
                  </div>
                  <p className="text-brand font-bold text-sm flex-shrink-0">
                    {c.totalDishCount ?? 0}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RewardsDashboard;
