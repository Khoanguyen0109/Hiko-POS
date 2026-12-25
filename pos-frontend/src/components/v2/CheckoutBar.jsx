import PropTypes from "prop-types";
import { useSelector } from "react-redux";
import { getTotalPrice, getSubtotal } from "../../redux/slices/cartSlice";
import { REWARD_PROGRAM_TYPE } from "@/constants/campaign";
import { formatVND } from "@/shared/lib/money";

const CheckoutBar = ({ onOpenCart, hidden }) => {
  const cartItems = useSelector((state) => state.cart.items);
  const subtotal = useSelector(getSubtotal);
  const total = useSelector(getTotalPrice);
  const appliedReward = useSelector((state) => state.rewards.appliedReward);

  const getRewardDiscountAmount = () => {
    if (!appliedReward) return 0;
    if (appliedReward.type === REWARD_PROGRAM_TYPE.FREE_DISH) {
      const prices = (cartItems || []).map(
        (item) => item.pricePerQuantity || item.price / (item.quantity || 1)
      );
      return prices.length > 0 ? Math.min(...prices) : 0;
    }
    if (appliedReward.type === REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT) {
      return Math.round(subtotal * (appliedReward.discountPercent || 0) / 100);
    }
    return 0;
  };

  const totalWithReward = Math.max(0, total - getRewardDiscountAmount());
  const itemCount = cartItems?.length || 0;

  if (hidden || itemCount === 0) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={onOpenCart}
      aria-label="View cart"
      className="group fixed inset-x-0 bottom-20 z-[45] w-full border-t border-[#343434] bg-[#1a1a1a]/95 px-4 py-3 text-left backdrop-blur-sm lg:hidden"
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))" }}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-[#ababab]">
            {itemCount} {itemCount === 1 ? "item" : "items"}
          </p>
          <p className="text-lg font-bold text-brand">
            {formatVND(totalWithReward)}
          </p>
        </div>
        <span className="flex min-h-[48px] items-center rounded-lg bg-brand px-5 text-sm font-semibold text-[#f5f5f5] transition-colors group-hover:bg-brand-hover group-active:scale-[0.98]">
          View cart
        </span>
      </div>
    </button>
  );
};

CheckoutBar.propTypes = {
  onOpenCart: PropTypes.func.isRequired,
  hidden: PropTypes.bool,
};

CheckoutBar.defaultProps = {
  hidden: false,
};

export default CheckoutBar;
