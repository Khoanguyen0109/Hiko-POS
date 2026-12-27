import { MdAdd, MdRemove } from "react-icons/md";
import { formatCompactPrice } from "./dishOptionsUtils";
import type { SelectedToppingQuantities, ToppingsByCategory } from "./dishOptionsUtils";

export interface DishToppingsListProps {
  toppingsByCategory: ToppingsByCategory;
  selectedToppings: SelectedToppingQuantities;
  onQuantityChange: (toppingId: string, change: number) => void;
}

/** Toppings grouped by category, each with a +/- quantity stepper; the bottom sheet's flat list style. */
const DishToppingsList = ({ toppingsByCategory, selectedToppings, onQuantityChange }: DishToppingsListProps): JSX.Element => (
  <div className="mt-5">
    <h4 className="text-[#888] text-xs font-semibold tracking-widest uppercase mb-3">Topping</h4>
    <div className="space-y-4">
      {Object.entries(toppingsByCategory).map(([categoryName, toppings]) => {
        const available = toppings.filter((topping) => topping.isAvailable);
        if (available.length === 0) return null;
        return (
          <div key={categoryName}>
            <p className="text-[#666] text-[11px] font-semibold tracking-widest uppercase mb-1">{categoryName}</p>
            {available.map((topping) => {
              const qty = selectedToppings[topping._id] || 0;
              return (
                <div key={topping._id} className="flex items-center justify-between py-3 border-b border-surface-hover last:border-b-0">
                  <span className="text-[#ddd] text-sm font-medium">{topping.name}</span>
                  <div className="flex items-center gap-2.5">
                    <span className="text-emerald-400 text-xs font-semibold min-w-[36px] text-right">
                      +{formatCompactPrice(topping.price)}
                    </span>
                    <button
                      onClick={() => onQuantityChange(topping._id, -1)}
                      disabled={qty <= 0}
                      className="w-7 h-7 rounded-lg bg-[#333] text-[#aaa] flex items-center justify-center disabled:opacity-30 transition-colors hover:bg-[#444]"
                    >
                      <MdRemove size={14} />
                    </button>
                    <span className="text-white text-sm font-semibold w-4 text-center">{qty}</span>
                    <button
                      onClick={() => onQuantityChange(topping._id, 1)}
                      className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center transition-colors hover:bg-emerald-500"
                    >
                      <MdAdd size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  </div>
);

export default DishToppingsList;
