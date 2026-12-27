import type { RewardProgramType } from "../constants/campaign";
import type { DishSize, OrderStatus, PaymentMethod, Vendor } from "../constants/order";
import type { PromotionType } from "../constants/promotion";
import type { Customer } from "./customer";

export type { DishSize, OrderStatus, PaymentMethod, Vendor };

export interface CartItemVariant {
  size: DishSize;
  price: number;
  cost?: number;
}

export interface CartTopping {
  toppingId: string;
  name: string;
  price: number;
  /** Per dish, not per line. */
  quantity: number;
  /** `price` times `quantity`, for one dish. */
  totalPrice: number;
}

/** Line in the cart. Sent to the backend as an order item when the order is placed. */
export interface CartItem {
  /** Client-side id, made when the line is added. */
  id: string;
  /** Only set for a topping sold on its own; a dish line leaves it out. */
  itemType?: "topping";
  /** Missing on a topping line. */
  dishId?: string;
  /** Only set on a topping line. */
  toppingId?: string;
  name: string;
  /** Unit price including toppings, after any item discount. */
  pricePerQuantity: number;
  quantity: number;
  /** Line total, after any item discount. */
  price: number;
  /** Prices before the discount. Set once a coupon that changes line prices is applied. */
  originalPricePerQuantity?: number;
  originalPrice?: number;
  /** Category name. */
  category: string;
  image: string | null;
  variant: CartItemVariant | null;
  toppings: CartTopping[] | null;
  note: string | null;
}

/** A reference that some endpoints populate. */
type Ref = string | { _id: string };

/** Line of a stored order. The optional prices are missing on old orders. */
export interface OrderItem {
  /** Missing on orders from before toppings were sold on their own. */
  itemType?: "dish" | "topping";
  /** Missing on a topping line, and null when the dish was deleted. */
  dishId?: Ref | null;
  /** Only set on a topping line. */
  toppingId?: Ref | null;
  name: string;
  /** Unit price including toppings, after any item discount. */
  pricePerQuantity?: number;
  quantity: number;
  /** Line total, after any item discount. */
  price: number;
  originalPricePerQuantity?: number;
  originalPrice?: number;
  /** Category name. */
  category?: string;
  image?: string | null;
  variant?: { size?: string; price?: number; cost?: number } | null;
  toppings?: { toppingId: Ref; name: string; price: number; quantity: number }[] | null;
  note?: string | null;
}

export interface OrderBills {
  /** Before any discount. */
  subtotal?: number;
  promotionDiscount?: number;
  rewardDiscount?: number;
  /** After the discounts. */
  total?: number;
  tax?: number;
  totalWithTax?: number;
}

export interface AppliedPromotion {
  name: string;
  type: PromotionType;
  discountAmount?: number;
  code?: string;
}

export interface AppliedReward {
  /** Null when no reward is applied. */
  rewardProgram?: { _id: string; name?: string } | null;
  type?: RewardProgramType;
  discountAmount?: number;
}

/** The change that an entry of the history is about. Entries were written in several shapes over time. */
export interface OrderChangeDetails {
  added?: { name: string; quantity: number }[];
  updated?: { name: string; from: number; to: number }[];
  removed?: { name: string; quantity: number }[];
  totalChange?: { from: number; to: number };
  /** Today a number of lines or a status; earlier an object with the total. */
  previousValue?: number | string | { total?: number } | null;
  newValue?: number | string | { total?: number } | null;
}

export interface OrderHistoryEntry {
  timestamp: string;
  /** Missing when the system made the change. */
  changedBy?: { userName?: string };
  changeType?: string;
  description: string;
  details?: OrderChangeDetails;
}

/** Order as returned by `GET /api/order/:id`. */
export interface Order {
  _id: string;
  orderStatus: OrderStatus;
  paymentMethod?: PaymentMethod | null;
  /** Missing on old orders. */
  thirdPartyVendor?: Vendor;
  /** Where the order was placed. Missing on orders from before this field existed; the backend default is `"pos"`. */
  source?: "pos" | "web";
  items: OrderItem[];
  bills?: OrderBills;
  appliedPromotions?: AppliedPromotion[];
  appliedReward?: AppliedReward | null;
  customer?: Pick<Customer, "_id" | "name" | "phone" | "nickname"> | null;
  customerDetails?: { name?: string; phone?: string };
  createdBy?: { userName?: string };
  orderHistory?: OrderHistoryEntry[];
}
