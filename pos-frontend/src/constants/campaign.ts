/** Prize on a campaign wheel. Keep in step with `pos-backend/models/campaignModel.ts`. */
export const CAMPAIGN_REWARD_TYPE = {
  PERCENTAGE_DISCOUNT: "percentage_discount",
  FREE_PRODUCT: "free_product",
  NO_PRIZE: "no_prize",
} as const;

export type CampaignRewardType = (typeof CAMPAIGN_REWARD_TYPE)[keyof typeof CAMPAIGN_REWARD_TYPE];

export const CAMPAIGN_REWARD_TYPE_LABEL: Record<CampaignRewardType, string> = {
  [CAMPAIGN_REWARD_TYPE.PERCENTAGE_DISCOUNT]: "Percentage discount",
  [CAMPAIGN_REWARD_TYPE.FREE_PRODUCT]: "Free product",
  [CAMPAIGN_REWARD_TYPE.NO_PRIZE]: "Try again (no prize)",
};

/** Loyalty reward. Keep in step with `pos-backend/models/rewardProgramModel.ts`. */
export const REWARD_PROGRAM_TYPE = {
  PERCENTAGE_DISCOUNT: "percentage_discount",
  FREE_DISH: "free_dish",
} as const;

export type RewardProgramType = (typeof REWARD_PROGRAM_TYPE)[keyof typeof REWARD_PROGRAM_TYPE];

export const REWARD_PROGRAM_TYPE_LABEL: Record<RewardProgramType, string> = {
  [REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT]: "Percentage Discount",
  [REWARD_PROGRAM_TYPE.FREE_DISH]: "Free Dish",
};

/** Keep in step with `pos-backend/models/campaignVoucherModel.ts`. */
export const VOUCHER_STATUS = {
  ACTIVE: "active",
  REDEEMED: "redeemed",
  EXPIRED: "expired",
} as const;

export type VoucherStatus = (typeof VOUCHER_STATUS)[keyof typeof VOUCHER_STATUS];

export const VOUCHER_STATUS_LABEL: Record<VoucherStatus, string> = {
  [VOUCHER_STATUS.ACTIVE]: "Active",
  [VOUCHER_STATUS.REDEEMED]: "Already redeemed",
  [VOUCHER_STATUS.EXPIRED]: "Expired",
};
