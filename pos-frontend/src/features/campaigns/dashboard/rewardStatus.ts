import { VIETNAM_TIMEZONE } from "@/shared/lib/date";
import type { CampaignParticipantRow, RewardStatus } from "@/types/campaign";

export const REWARD_STATUS: Record<RewardStatus, { label: string; className: string }> = {
  redeemed: { label: "Redeemed", className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
  not_redeemed: { label: "Not redeemed", className: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
  expired: { label: "Expired", className: "bg-line text-content-muted border-[#4a4a4a]" },
  no_prize: { label: "No prize", className: "bg-surface-hover text-content-subtle border-line" },
  unknown: { label: "No active voucher", className: "bg-surface-hover text-content-subtle border-line" },
};

export const formatTimestamp = (timestamp: string | null | undefined): string => {
  if (!timestamp) return "—";
  return new Date(timestamp).toLocaleString("vi-VN", {
    timeZone: VIETNAM_TIMEZONE,
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

/** The status to show for a participant: the backend's, or a guess from whether a voucher is live. */
export const getRewardStatusKey = (participant: CampaignParticipantRow): RewardStatus => {
  if (participant.rewardStatus && REWARD_STATUS[participant.rewardStatus]) return participant.rewardStatus;
  return participant.hasActiveVoucher ? "not_redeemed" : "no_prize";
};
