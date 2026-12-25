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
