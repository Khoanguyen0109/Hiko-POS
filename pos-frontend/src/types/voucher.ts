import type { CampaignRewardType, VoucherStatus } from "../constants/campaign";

export type { VoucherStatus };

/** Returned by `GET /api/voucher/validate/:qrToken`. */
export interface VoucherPreview {
  valid: boolean;
  status: VoucherStatus;
  rewardLabel: string;
  rewardType: CampaignRewardType;
  discountPercent?: number;
  freeDish?: { _id: string; name: string; price?: number };
  voucherCode: string;
  phone: string;
  expiresAt: string | null;
  campaignName?: string;
}

/** Returned by `POST /api/voucher/redeem`. */
export interface VoucherRedemption {
  success: true;
  voucherCode: string;
  rewardLabel: string;
}
