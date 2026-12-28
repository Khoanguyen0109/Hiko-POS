import type { ReactElement } from "react";
import type { CampaignParticipantRow } from "@/types/campaign";
import { formatTimestamp, getRewardStatusKey, REWARD_STATUS } from "./rewardStatus";

interface RewardStatusCellProps {
  participant: CampaignParticipantRow;
}

export const RewardStatusCell = ({ participant }: RewardStatusCellProps): ReactElement => {
  const statusKey = getRewardStatusKey(participant);
  const status = REWARD_STATUS[statusKey];

  return (
    <div className="flex flex-col items-start gap-1">
      <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${status.className}`}>
        {status.label}
      </span>
      {participant.rewardLabel ? <p className="text-content text-xs">{participant.rewardLabel}</p> : null}
      {statusKey === "redeemed" && participant.redeemedAt ? (
        <p className="text-content-subtle text-[11px]">{formatTimestamp(participant.redeemedAt)}</p>
      ) : null}
    </div>
  );
};
