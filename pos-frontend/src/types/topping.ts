/** Topping picked for a dish, before it is added to the cart. */
export interface SelectedTopping {
  toppingId: string;
  quantity: number;
}

/** Group of toppings, as returned by `GET /api/topping-category` in its display order. */
export interface ToppingCategory {
  _id: string;
  name: string;
}

/** A topping of the list, with the price and availability in the active store. */
export interface Topping {
  _id: string;
  name: string;
  description?: string;
  price: number;
  /** The price that all stores share. */
  catalogPrice?: number;
  /** The name of its category. */
  category: string;
  isAvailable: boolean;
}

/** What a store changes about a topping, as returned by `GET /api/topping/:id/store`. */
export interface ToppingStoreSettings {
  isAvailable: boolean;
  /** Null for the price of the catalog. */
  price: number | null;
}

/** One row of `GET /api/topping/:id/stores`. */
export interface ToppingStoreRow extends ToppingStoreSettings {
  storeId: string;
}
