import { MdAdd, MdRemove } from "react-icons/md";
import { formatCompactPrice } from "./dishOptionsUtils";

export interface DishQuantityFooterProps {
  quantity: number;
  onQuantityChange: (change: number) => void;
  totalPrice: number;
  isAvailable: boolean;
  onAddToCart: () => void;
}

/** Quantity stepper and the add-to-order button, pinned to the bottom of the sheet. */
const DishQuantityFooter = ({ quantity, onQuantityChange, totalPrice, isAvailable, onAddToCart }: DishQuantityFooterProps): JSX.Element => (
  <div className="px-5 pb-5 pt-3 flex-shrink-0 border-t border-surface-hover">
    <div className="flex items-center justify-between py-3">
      <span className="text-[#888] text-xs font-semibold tracking-widest uppercase">Số lượng</span>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => onQuantityChange(-1)}
          disabled={quantity <= 1}
          className="w-8 h-8 rounded-lg bg-[#333] text-[#aaa] flex items-center justify-center disabled:opacity-30 transition-colors hover:bg-[#444]"
        >
          <MdRemove size={16} />
        </button>
        <span className="text-white text-base font-semibold w-6 text-center">{quantity}</span>
        <button
          type="button"
          onClick={() => onQuantityChange(1)}
          className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center transition-colors hover:bg-emerald-500"
        >
          <MdAdd size={16} />
        </button>
      </div>
    </div>
    <button
      onClick={onAddToCart}
      disabled={!isAvailable}
      className="w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-base transition-colors"
    >
      {isAvailable ? `+ Thêm vào đơn · ${formatCompactPrice(totalPrice)}` : "Hết hàng"}
    </button>
  </div>
);

export default DishQuantityFooter;
