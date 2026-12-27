import type { ReactElement } from "react";
import {
  MdBarChart,
  MdCardGiftcard,
  MdCasino,
  MdCheckCircle,
  MdConfirmationNumber,
  MdEmojiEvents,
  MdPeople,
  MdTrendingDown,
} from "react-icons/md";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/shared/LoadingState";
import StoreSummariesTable from "@/features/dashboard/metrics/StoreSummariesTable";
import { CampaignPerformanceTable } from "./CampaignPerformanceTable";
import { PrizeAndTrendPanels } from "./PrizeAndTrendPanels";
import { UsedPhonesTable } from "./UsedPhonesTable";
import { formatTimestamp } from "./rewardStatus";
import { useRedeemRewardAnalytics } from "./useRedeemRewardAnalytics";

interface RedeemRewardDashboardProps {
  dateFilter: string;
  customDateRange: { startDate: string; endDate: string };
}

const activityLabel = (type: string): string => {
  if (type === "win") return "Won prize";
  if (type === "redeem") return "Redeemed";
  return "Played";
};

/** The "Redeem Reward" tab of the admin dashboard: spin campaign analytics, brand-wide. */
const RedeemRewardDashboard = ({ dateFilter, customDateRange }: RedeemRewardDashboardProps): ReactElement => {
  const {
    campaigns,
    campaignsLoading,
    selectedCampaignId,
    setSelectedCampaignId,
    dashboardAnalytics,
    isLoading,
    clearingId,
    handleClearParticipation,
    handleExportUsedPhones,
  } = useRedeemRewardAnalytics({ dateFilter, customDateRange });

  if (isLoading || campaignsLoading) return <LoadingState message="Loading redeem reward analytics…" />;

  if (!dashboardAnalytics?.summary) {
    return (
      <EmptyState
        icon={MdCasino}
        variant="rich"
        title="No campaign analytics available"
        message="Create campaigns and collect spin data to see metrics here"
      />
    );
  }

  const {
    summary,
    campaignPerformance = [],
    prizeDistribution = [],
    redemptionsByStore = [],
    dailyTrend = [],
    recentActivity = [],
    participants = [],
  } = dashboardAnalytics;

  const storeSummaries = redemptionsByStore.map((row) => ({
    store: { id: row.storeId, name: row.storeName, code: "" },
    count: row.count,
  }));

  return (
    <div className="space-y-4 sm:space-y-6 lg:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-sm text-content-muted">Brand-wide · spin campaign analytics</p>
        <select
          value={selectedCampaignId}
          onChange={(e) => setSelectedCampaignId(e.target.value)}
          className="bg-surface-input border border-line text-content text-sm rounded-lg px-3 py-2 min-w-[200px]"
        >
          <option value="">All campaigns</option>
          {campaigns.map((campaign) => (
            <option key={campaign._id} value={campaign._id}>
              {campaign.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3 sm:gap-4">
        <div className="bg-surface-input rounded-lg p-4 sm:p-5 border border-line">
          <div className="flex items-center justify-between mb-3">
            <MdCasino className="text-xl text-brand" />
            <span className="text-content-muted text-xs">Period</span>
          </div>
          <h3 className="text-xl font-bold text-content mb-1">{summary.totalPlays ?? 0}</h3>
          <p className="text-content-muted text-xs sm:text-sm">Total Plays</p>
        </div>

        <div className="bg-surface-input rounded-lg p-4 sm:p-5 border border-line">
          <div className="flex items-center justify-between mb-3">
            <MdEmojiEvents className="text-xl text-[#10B981]" />
            <span className="text-content-muted text-xs">Period</span>
          </div>
          <h3 className="text-xl font-bold text-content mb-1">{summary.totalWins ?? 0}</h3>
          <p className="text-content-muted text-xs sm:text-sm">Total Wins</p>
        </div>

        <div className="bg-surface-input rounded-lg p-4 sm:p-5 border border-line">
          <div className="flex items-center justify-between mb-3">
            <MdTrendingDown className="text-xl text-[#EF4444]" />
            <span className="text-content-muted text-xs">Period</span>
          </div>
          <h3 className="text-xl font-bold text-content mb-1">{summary.totalLosses ?? 0}</h3>
          <p className="text-content-muted text-xs sm:text-sm">Try Again</p>
        </div>

        <div className="bg-surface-input rounded-lg p-4 sm:p-5 border border-line">
          <div className="flex items-center justify-between mb-3">
            <MdBarChart className="text-xl text-[#8B5CF6]" />
            <span className="text-content-muted text-xs">Rate</span>
          </div>
          <h3 className="text-xl font-bold text-content mb-1">{summary.winRate ?? 0}%</h3>
          <p className="text-content-muted text-xs sm:text-sm">Win Rate</p>
        </div>

        <div className="bg-surface-input rounded-lg p-4 sm:p-5 border border-line">
          <div className="flex items-center justify-between mb-3">
            <MdCheckCircle className="text-xl text-brand" />
            <span className="text-content-muted text-xs">Period</span>
          </div>
          <h3 className="text-xl font-bold text-content mb-1">{summary.vouchersRedeemed ?? 0}</h3>
          <p className="text-content-muted text-xs sm:text-sm">Redeemed</p>
        </div>

        <div className="bg-surface-input rounded-lg p-4 sm:p-5 border border-line">
          <div className="flex items-center justify-between mb-3">
            <MdCardGiftcard className="text-xl text-[#F59E0B]" />
            <span className="text-content-muted text-xs">Rate</span>
          </div>
          <h3 className="text-xl font-bold text-content mb-1">{summary.redemptionRate ?? 0}%</h3>
          <p className="text-content-muted text-xs sm:text-sm">Redemption Rate</p>
        </div>

        <div className="bg-surface-input rounded-lg p-4 sm:p-5 border border-line">
          <div className="flex items-center justify-between mb-3">
            <MdConfirmationNumber className="text-xl text-[#3B82F6]" />
            <span className="text-content-muted text-xs">Live</span>
          </div>
          <h3 className="text-xl font-bold text-content mb-1">{summary.activeVouchers ?? 0}</h3>
          <p className="text-content-muted text-xs sm:text-sm">Active Vouchers</p>
        </div>
      </div>

      <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
        <div className="flex items-center gap-2 mb-4">
          <MdPeople className="text-brand" />
          <span className="text-content font-semibold">{summary.uniqueParticipants ?? 0} unique participants in period</span>
        </div>
      </div>

      <CampaignPerformanceTable campaignPerformance={campaignPerformance} onSelectCampaign={setSelectedCampaignId} />

      <UsedPhonesTable
        participants={participants}
        clearingId={clearingId}
        onClear={handleClearParticipation}
        onExport={() => {
          const campaignLabel = selectedCampaignId
            ? campaigns.find((campaign) => campaign._id === selectedCampaignId)?.name
            : "all-campaigns";
          handleExportUsedPhones(participants, campaignLabel);
        }}
      />

      <PrizeAndTrendPanels prizeDistribution={prizeDistribution} dailyTrend={dailyTrend} />

      {storeSummaries.length > 0 && (
        <StoreSummariesTable
          title="Redemptions by Store"
          summaries={storeSummaries}
          columns={[{ key: "count", label: "Redemptions" }]}
        />
      )}

      <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
        <h3 className="text-content font-semibold text-base sm:text-lg mb-4">Recent Activity</h3>
        {recentActivity.length === 0 ? (
          <p className="text-content-muted text-center py-4 text-sm">No recent activity</p>
        ) : (
          <div className="space-y-2">
            {recentActivity.map((item, idx) => (
              <div
                key={`${item.type}-${item.timestamp}-${idx}`}
                className="flex items-start justify-between gap-3 py-2 border-b border-line last:border-b-0"
              >
                <div className="min-w-0">
                  <p className="text-content text-sm font-medium">
                    {activityLabel(item.type)}
                    {item.rewardLabel ? ` · ${item.rewardLabel}` : ""}
                  </p>
                  <p className="text-content-muted text-xs truncate">
                    {item.phone} · {item.campaignName}
                    {item.storeName ? ` · ${item.storeName}` : ""}
                  </p>
                </div>
                <span className="text-content-subtle text-xs whitespace-nowrap">{formatTimestamp(item.timestamp)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default RedeemRewardDashboard;
