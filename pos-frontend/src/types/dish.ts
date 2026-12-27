import type { DishSize } from "../constants/order";
import type { Category } from "./category";

export type { DishSize };

export interface DishSizeVariant {
  size: DishSize;
  price: number;
  /** The backend makes sure that one size of a dish is the default. */
  isDefault: boolean;
  /** Missing from endpoints that do not select it. */
  cost?: number;
}

/** A dish of the catalog, which all stores share. Lists of a store hold the prices of that store. */
export interface Dish {
  _id: string;
  name: string;
  /** Used when the dish has no sizes. */
  price: number;
  /** An id, or populated by the endpoints that return dishes. */
  category: string | Pick<Category, "_id" | "name"> | null;
  note?: string;
  image?: string;
  hasSizeVariants: boolean;
  sizeVariants: DishSizeVariant[];
  isAvailable: boolean;
}

/** What one store changed about a dish. Without a price, the one of the catalog counts. */
export interface DishStoreSettings {
  /** False when the store has changed nothing. */
  exists: boolean;
  isAvailable: boolean;
  price: number | null;
  sizeVariants: Pick<DishSizeVariant, "size" | "price">[];
}

/** One row of `GET /api/dish/:id/stores`. */
export interface DishStoreRow extends DishStoreSettings {
  storeId: string;
}
