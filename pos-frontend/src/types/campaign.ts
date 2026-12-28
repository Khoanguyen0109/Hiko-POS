import type { CampaignRewardType } from "@/constants/campaign";

/** A dish that can be won, as it comes with a slot. */
export interface FreeDish {
  _id: string;
  name: string;
  price?: number;
}

export interface WheelSlot {
  label: string;
  rewardType: CampaignRewardType;
  /** Only for a percentage discount. */
  discountPercent?: number | null;
  /** Only for a free product. Null when the dish was deleted. */
  freeDish?: FreeDish | null;
  /** The chance of the slot is its share of the weight of all slots. */
  weight: number;
  /** Hex color, such as "#b9d77a". */
  color: string;
}

/** A spin campaign as returned by `GET /api/campaign`. */
export interface Campaign {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  /** Start of the first day in Vietnam. */
  startDate?: string | null;
  /** Last millisecond of the last day in Vietnam. */
  endDate?: string | null;
  isActive: boolean;
  maxPlaysPerPhone: number;
  wheelSlots: WheelSlot[];
}

export interface CampaignAnalyticsSummary {
  totalPlays?: number;
  totalWins?: number;
  totalLosses?: number;
  winRate?: number;
  vouchersRedeemed?: number;
  redemptionRate?: number;
  activeVouchers?: number;
  uniqueParticipants?: number;
}

export interface CampaignPerformanceRow {
  campaignId: string;
  name: string;
  slug: string;
  plays: number;
  wins: number;
  winRate: number;
  redeemed: number;
  redemptionRate: number;
  activeVouchers: number;
}

export interface CampaignPrizeRow {
  rewardLabel: string;
  rewardType: string;
  count: number;
  redeemed: number;
}

export interface CampaignStoreRedemptionRow {
  storeId: string;
  storeName: string;
  count: number;
}

export interface CampaignDailyTrendRow {
  date: string;
  plays: number;
  wins: number;
  redemptions: number;
}

export interface CampaignActivityRow {
  type: "win" | "redeem" | "play";
  timestamp: string;
  phone: string;
  campaignName: string;
  storeName?: string;
  rewardLabel?: string;
}

/** A participant's status in one campaign, over the chosen period. */
export type RewardStatus = "redeemed" | "not_redeemed" | "expired" | "no_prize" | "unknown";

export interface CampaignParticipantRow {
  participationId: string;
  phone: string;
  campaignName: string;
  rewardLabel?: string;
  rewardStatus?: RewardStatus;
  hasActiveVoucher?: boolean;
  redeemedAt?: string | null;
  playCount: number;
  maxPlaysPerPhone: number;
  lastPlayedAt?: string | null;
}

/** `GET /api/campaign/analytics/dashboard`. */
export interface CampaignDashboardAnalytics {
  summary?: CampaignAnalyticsSummary;
  campaignPerformance?: CampaignPerformanceRow[];
  prizeDistribution?: CampaignPrizeRow[];
  redemptionsByStore?: CampaignStoreRedemptionRow[];
  dailyTrend?: CampaignDailyTrendRow[];
  recentActivity?: CampaignActivityRow[];
  participants?: CampaignParticipantRow[];
}
