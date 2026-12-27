import { FaShoppingCart } from "react-icons/fa";
import { formatVND } from "@/shared/lib/money";

export interface DishSelectionFooterProps {
  toppingsPrice: number;
  quantity: number;
  totalPrice: number;
  isAvailable: boolean;
  onAddToCart: () => void;
}

/** The totals breakdown and add-to-cart button of the "select options" modal's footer. */
const DishSelectionFooter = ({ toppingsPrice, quantity, totalPrice, isAvailable, onAddToCart }: DishSelectionFooterProps): JSX.Element => (
  <>
    <div className="mb-4 space-y-2">
      {toppingsPrice > 0 && (
        <div className="flex items-center justify-between">
          <span className="text-content-muted">Toppings:</span>
          <span className="text-content">{formatVND(toppingsPrice)}</span>
        </div>
      )}

      <div className="flex items-center justify-between">
        <span className="text-content-muted">Quantity:</span>
        <span className="text-content">×{quantity}</span>
      </div>

      <div className="flex items-center justify-between border-t border-line pt-2">
        <span className="text-lg font-medium text-content-muted">Total:</span>
        <span className="text-2xl font-bold text-brand">{formatVND(totalPrice)}</span>
      </div>
    </div>

    <button
      onClick={onAddToCart}
      disabled={!isAvailable}
      className="flex h-10 w-full items-center justify-center gap-3 rounded-lg bg-brand px-6 text-sm font-bold text-content transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
    >
      <FaShoppingCart size={16} />
      {isAvailable ? "Add to Cart" : "Not Available"}
    </button>
  </>
);

export default DishSelectionFooter;
