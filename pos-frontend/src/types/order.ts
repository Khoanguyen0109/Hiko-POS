import type { DishSize, OrderStatus, PaymentMethod, Vendor } from "../constants/order";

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
