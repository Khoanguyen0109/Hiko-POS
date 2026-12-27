import type { Topping } from "@/types/topping";

/** Compact price in thousands for the dish bottom sheet, e.g. 55000 -> "55k". */
export const formatCompactPrice = (price: number): string => {
  if (!price && price !== 0) return "0k";
  const k = Math.round(price / 1000);
  return `${k}k`;
};

/** `GET /api/topping/by-category`: toppings grouped by their category name. */
export type ToppingsByCategory = Record<string, Topping[]>;

/** Chosen quantity of each topping, by topping id; a topping removed from the order is absent. */
export type SelectedToppingQuantities = Record<string, number>;

export interface SelectedToppingLine {
  toppingId: string;
  name: string;
  price: number;
  quantity: number;
  totalPrice: number;
}

/** Looks a topping up across every category, since the selection only keeps its id. */
export const findToppingById = (toppingsByCategory: ToppingsByCategory, toppingId: string): Topping | null => {
  for (const category of Object.values(toppingsByCategory)) {
    const topping = category.find((t) => t._id === toppingId);
    if (topping) return topping;
  }
  return null;
};

/** Sum of the selected toppings, at their chosen quantities. */
export const getToppingsPrice = (toppingsByCategory: ToppingsByCategory, selectedToppings: SelectedToppingQuantities): number => {
  let total = 0;
  Object.entries(selectedToppings).forEach(([toppingId, qty]) => {
    const topping = findToppingById(toppingsByCategory, toppingId);
    if (topping && qty > 0) {
      total += topping.price * qty;
    }
  });
  return total;
};

/** The selected toppings as the line items a cart or order item carries. */
export const buildSelectedToppingLines = (
  toppingsByCategory: ToppingsByCategory,
  selectedToppings: SelectedToppingQuantities
): SelectedToppingLine[] =>
  Object.entries(selectedToppings)
    .filter(([, qty]) => qty > 0)
    .map(([toppingId, qty]) => {
      const topping = findToppingById(toppingsByCategory, toppingId);
      return {
        toppingId,
        name: topping?.name ?? "",
        price: topping?.price ?? 0,
        quantity: qty,
        totalPrice: (topping?.price ?? 0) * qty,
      };
    });

/** Adds, or removes at zero, one topping's chosen quantity. */
export const changeToppingQuantity = (
  selected: SelectedToppingQuantities,
  toppingId: string,
  change: number
): SelectedToppingQuantities => {
  const current = selected[toppingId] || 0;
  const next = Math.max(0, current + change);
  if (next === 0) {
    const rest = { ...selected };
    delete rest[toppingId];
    return rest;
  }
  return { ...selected, [toppingId]: next };
};
