import type { ReactElement } from "react";
import type { CampaignPerformanceRow } from "@/types/campaign";

interface CampaignPerformanceTableProps {
  campaignPerformance: CampaignPerformanceRow[];
  onSelectCampaign: (campaignId: string) => void;
}

/** The "Campaign Performance" table; clicking a row filters the rest of the dashboard by it. */
export const CampaignPerformanceTable = ({ campaignPerformance, onSelectCampaign }: CampaignPerformanceTableProps): ReactElement => (
  <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
    <h3 className="text-content font-semibold text-base sm:text-lg mb-4">Campaign Performance</h3>
    {campaignPerformance.length === 0 ? (
      <p className="text-content-muted text-center py-4 text-sm">No campaign data in this period</p>
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-line">
              <th className="text-left py-2 px-2 text-content-muted text-xs font-medium">Campaign</th>
              <th className="text-right py-2 px-2 text-content-muted text-xs font-medium">Plays</th>
              <th className="text-right py-2 px-2 text-content-muted text-xs font-medium">Wins</th>
              <th className="text-right py-2 px-2 text-content-muted text-xs font-medium">Win %</th>
              <th className="text-right py-2 px-2 text-content-muted text-xs font-medium">Redeemed</th>
              <th className="text-right py-2 px-2 text-content-muted text-xs font-medium">Redeem %</th>
              <th className="text-right py-2 px-2 text-content-muted text-xs font-medium">Active</th>
            </tr>
          </thead>
          <tbody>
            {campaignPerformance.map((row) => (
              <tr
                key={row.campaignId}
                onClick={() => onSelectCampaign(row.campaignId)}
                className="border-b border-line hover:bg-surface-raised cursor-pointer last:border-b-0"
              >
                <td className="py-3 px-2">
                  <p className="text-content text-sm font-medium">{row.name}</p>
                  <p className="text-content-subtle text-xs">{row.slug}</p>
                </td>
                <td className="py-3 px-2 text-right text-sm text-content">{row.plays}</td>
                <td className="py-3 px-2 text-right text-sm text-content">{row.wins}</td>
                <td className="py-3 px-2 text-right text-sm text-brand">{row.winRate}%</td>
                <td className="py-3 px-2 text-right text-sm text-content">{row.redeemed}</td>
                <td className="py-3 px-2 text-right text-sm text-brand">{row.redemptionRate}%</td>
                <td className="py-3 px-2 text-right text-sm text-content">{row.activeVouchers}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </div>
);
