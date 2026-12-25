import type { RewardProgramType } from "../constants/campaign";
import type { Customer } from "./customer";

export type { RewardProgramType };

/** One unredeemed reward. A program earned twice is listed twice. */
export interface AvailableReward {
  rewardProgramId: string;
  name: string;
  description: string;
  type: RewardProgramType;
  dishThreshold: number;
  discountPercent: number | null;
  maxFreeDishValue: number | null;
  earnedAtDishCount: number;
  /** Category ids. */
  eligibleCategories: string[];
}

export interface RewardProgress {
  rewardProgramId: string;
  name: string;
  dishCount: number;
  dishThreshold: number;
  cycleLength: number;
  /** Empty when the program counts every dish. */
  categoryLabels: string[];
}

/** Returned by `GET /api/customer/:id/rewards`. */
export interface CustomerRewards {
  customer: Customer;
  rewards: AvailableReward[];
  progress: RewardProgress[];
}
