export interface Customer {
  _id: string;
  name: string;
  phone: string;
  nickname: string;
  totalDishCount: number;
  /** Dishes bought, keyed by category id. */
  categoryDishCounts: Record<string, number>;
  phoneVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
