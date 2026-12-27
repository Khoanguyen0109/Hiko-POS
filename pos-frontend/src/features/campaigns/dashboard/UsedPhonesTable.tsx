import type { ReactElement } from "react";
import { MdDeleteOutline, MdFileDownload } from "react-icons/md";
import type { CampaignParticipantRow } from "@/types/campaign";
import { formatTimestamp } from "./rewardStatus";
import { RewardStatusCell } from "./RewardStatusCell";

interface UsedPhonesTableProps {
  participants: CampaignParticipantRow[];
  clearingId: string;
  onClear: (participant: CampaignParticipantRow) => void;
  onExport: () => void;
}

/** The admin-only "Used Phones" table, with the clear-phone and export actions. */
export const UsedPhonesTable = ({ participants, clearingId, onClear, onExport }: UsedPhonesTableProps): ReactElement => (
  <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-1">
      <h3 className="text-content font-semibold text-base sm:text-lg">Used Phones</h3>
      <button
        type="button"
        onClick={onExport}
        disabled={participants.length === 0}
        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-line bg-surface-raised px-3 py-2 text-xs font-medium text-content transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40"
      >
        <MdFileDownload size={15} />
        Export TSV
      </button>
    </div>
    <p className="text-content-muted text-xs sm:text-sm mb-4">
      Admin only — clear a phone to let the customer spin again for that campaign.
    </p>
    {participants.length === 0 ? (
      <p className="text-content-muted text-center py-4 text-sm">No participants in this period</p>
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-line">
              <th className="text-left py-2 px-2 text-content-muted text-xs font-medium">Phone</th>
              <th className="text-left py-2 px-2 text-content-muted text-xs font-medium">Campaign</th>
              <th className="text-left py-2 px-2 text-content-muted text-xs font-medium">Reward</th>
              <th className="text-right py-2 px-2 text-content-muted text-xs font-medium">Plays</th>
              <th className="text-left py-2 px-2 text-content-muted text-xs font-medium">Last played</th>
              <th className="text-right py-2 px-2 text-content-muted text-xs font-medium">Action</th>
            </tr>
          </thead>
          <tbody>
            {participants.map((participant) => (
              <tr key={participant.participationId} className="border-b border-line last:border-b-0">
                <td className="py-3 px-2 text-sm text-content">{participant.phone}</td>
                <td className="py-3 px-2 text-sm text-content">{participant.campaignName}</td>
                <td className="py-3 px-2">
                  <RewardStatusCell participant={participant} />
                </td>
                <td className="py-3 px-2 text-right text-sm text-content">
                  {participant.playCount}/{participant.maxPlaysPerPhone}
                </td>
                <td className="py-3 px-2 text-sm text-content-muted">{formatTimestamp(participant.lastPlayedAt)}</td>
                <td className="py-3 px-2 text-right">
                  <button
                    type="button"
                    onClick={() => onClear(participant)}
                    disabled={clearingId === participant.participationId}
                    className="inline-flex items-center gap-1 rounded-md border border-red-500/30 px-2.5 py-1.5 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/10 disabled:opacity-50"
                  >
                    <MdDeleteOutline size={14} />
                    {clearingId === participant.participationId ? "Clearing…" : "Clear phone"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </div>
);
