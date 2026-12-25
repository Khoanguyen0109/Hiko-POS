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
