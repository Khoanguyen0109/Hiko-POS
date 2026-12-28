import type { RewardProgramType } from "../constants/campaign";
import type { Category } from "./category";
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

/** A loyalty program as returned by `GET /api/reward-program`. */
export interface RewardProgram {
  _id: string;
  name: string;
  description?: string;
  type: RewardProgramType;
  /** Number of dishes that earns the reward. */
  dishThreshold: number;
  /** Number of dishes after which counting starts again; null for the threshold. */
  cycleLength?: number | null;
  /** Only for a percentage discount. */
  discountPercent?: number | null;
  /** Only for a free dish; null for no limit. */
  maxFreeDishValue?: number | null;
  /** Lower numbers come first. */
  priority: number;
  isActive: boolean;
  /** Empty when every dish counts. */
  eligibleCategories: Pick<Category, "_id" | "name" | "color">[];
}
