import type { ReactElement } from "react";
import type { CampaignDailyTrendRow, CampaignPrizeRow } from "@/types/campaign";

interface PrizeAndTrendPanelsProps {
  prizeDistribution: CampaignPrizeRow[];
  dailyTrend: CampaignDailyTrendRow[];
}

/** The "Prize Distribution" and "Daily Trend" panels, side by side. */
export const PrizeAndTrendPanels = ({ prizeDistribution, dailyTrend }: PrizeAndTrendPanelsProps): ReactElement => (
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
    <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
      <h3 className="text-content font-semibold text-base sm:text-lg mb-4">Prize Distribution</h3>
      {prizeDistribution.length === 0 ? (
        <p className="text-content-muted text-center py-4 text-sm">No prizes issued in this period</p>
      ) : (
        <div className="space-y-3">
          {prizeDistribution.map((prize) => (
            <div key={`${prize.rewardLabel}-${prize.rewardType}`} className="py-2 border-b border-line last:border-b-0">
              <div className="flex items-center justify-between mb-1">
                <p className="text-content font-medium text-sm truncate">{prize.rewardLabel}</p>
                <span className="text-brand font-bold text-sm ml-2">{prize.count}</span>
              </div>
              <div className="flex gap-4 text-xs text-content-muted">
                <span>Type: {prize.rewardType.replace("_", " ")}</span>
                <span>Redeemed: {prize.redeemed}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>

    <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
      <h3 className="text-content font-semibold text-base sm:text-lg mb-4">Daily Trend</h3>
      {dailyTrend.length === 0 ? (
        <p className="text-content-muted text-center py-4 text-sm">No daily activity in this period</p>
      ) : (
        <div className="space-y-2">
          {dailyTrend.map((day) => (
            <div key={day.date} className="flex items-center justify-between py-2 border-b border-line last:border-b-0">
              <p className="text-content text-sm font-medium">{day.date}</p>
              <div className="flex gap-3 text-xs text-content-muted">
                <span>
                  Plays: <span className="text-content">{day.plays}</span>
                </span>
                <span>
                  Wins: <span className="text-content">{day.wins}</span>
                </span>
                <span>
                  Redeemed: <span className="text-content">{day.redemptions}</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  </div>
);
