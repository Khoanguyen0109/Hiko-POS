import { IoMdArrowDown, IoMdArrowUp } from "react-icons/io";
import { MdAdd, MdRemove } from "react-icons/md";
import { formatVND } from "@/shared/lib/money";
import type { SelectedToppingQuantities, ToppingsByCategory } from "./dishOptionsUtils";

export interface DishToppingsAccordionProps {
  toppingsByCategory: ToppingsByCategory;
  selectedToppings: SelectedToppingQuantities;
  expandedCategories: Record<string, boolean>;
  onToggleCategory: (categoryName: string) => void;
  onQuantityChange: (toppingId: string, change: number) => void;
  toppingsLoading: boolean;
}

/** Toppings grouped by category, each collapsible, with a +/- stepper; the "select options" modal's accordion style. */
const DishToppingsAccordion = ({
  toppingsByCategory,
  selectedToppings,
  expandedCategories,
  onToggleCategory,
  onQuantityChange,
  toppingsLoading,
}: DishToppingsAccordionProps): JSX.Element | null => {
  if (Object.keys(toppingsByCategory).length === 0) return null;

  return (
    <div className="px-6 pb-4">
      <h4 className="text-content font-semibold mb-3">Add Toppings (Optional)</h4>
      <div className="space-y-2">
        {Object.entries(toppingsByCategory).map(([categoryName, toppings]) => {
          const isExpanded = expandedCategories[categoryName];
          const categoryToppingsCount = toppings.filter((topping) => selectedToppings[topping._id] > 0).length;

          return (
            <div key={categoryName} className="border border-line rounded-lg overflow-hidden">
              <button
                onClick={() => onToggleCategory(categoryName)}
                className="w-full h-10 px-4 bg-surface-input hover:bg-line transition-colors flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="text-content font-medium">{categoryName}</span>
                  {categoryToppingsCount > 0 && (
                    <span className="bg-brand text-content text-xs px-2 py-1 rounded-full font-medium">{categoryToppingsCount} selected</span>
                  )}
                </div>
                {isExpanded ? <IoMdArrowUp className="text-content-muted" size={20} /> : <IoMdArrowDown className="text-content-muted" size={20} />}
              </button>

              {isExpanded && (
                <div className="bg-surface-raised border-t border-line">
                  {toppings
                    .filter((topping) => topping.isAvailable)
                    .map((topping) => {
                      const quantity = selectedToppings[topping._id] || 0;

                      return (
                        <div key={topping._id} className="p-4 border-b border-line last:border-b-0">
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <h5 className="text-content font-medium">{topping.name}</h5>
                              {topping.description && <p className="text-content-muted text-sm">{topping.description}</p>}
                              <p className="text-brand font-bold">{formatVND(topping.price)}</p>
                            </div>

                            <div className="flex items-center gap-3">
                              <button
                                onClick={() => onQuantityChange(topping._id, -1)}
                                disabled={quantity <= 0}
                                className="h-10 w-10 rounded-lg bg-surface-input text-brand hover:bg-line disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                              >
                                <MdRemove size={16} />
                              </button>

                              <span className="text-content font-bold min-w-[30px] text-center">{quantity}</span>

                              <button
                                onClick={() => onQuantityChange(topping._id, 1)}
                                className="h-10 w-10 rounded-lg bg-surface-input text-brand hover:bg-line transition-colors flex items-center justify-center"
                              >
                                <MdAdd size={16} />
                              </button>
                            </div>
                          </div>

                          {quantity > 0 && (
                            <div className="text-right">
                              <span className="text-brand text-sm font-medium">Subtotal: {formatVND(topping.price * quantity)}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}

                  {toppings.filter((topping) => topping.isAvailable).length === 0 && (
                    <div className="p-4 text-center text-content-muted">No available toppings in this category</div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {toppingsLoading && (
        <div className="text-center py-4">
          <div className="inline-block w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin" />
          <p className="text-content-muted text-sm mt-2">Loading toppings...</p>
        </div>
      )}
    </div>
  );
};

export default DishToppingsAccordion;
