import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { MdClose } from "react-icons/md";
import CustomerLookup from "@/features/orders/menu/CustomerLookup";
import RewardSelector from "@/features/orders/menu/RewardSelector";
import CartInfo from "@/features/orders/menu/CartInfo";
import Bill from "@/features/orders/menu/Bill";
import OrderTypePicker from "./OrderTypePicker";
import PaymentButtons from "./PaymentButtons";
import { useV2Ui } from "../../hooks/useV2Ui";
import { useSelector } from "react-redux";
import { useCreateOrderMutation, PLACE_ORDER_CACHE_KEY } from "../../redux/api/endpoints";

const CartDrawer = ({ isOpen, onClose }) => {
  const billRef = useRef(null);
  const { v2UiEnabled } = useV2Ui();
  const [, { isLoading: loading }] = useCreateOrderMutation({
    fixedCacheKey: PLACE_ORDER_CACHE_KEY,
  });
  const cartItems = useSelector((state) => state.cart.items);
  const cartEmpty = !cartItems?.length;
  const [bankingQrOpen, setBankingQrOpen] = useState(false);

  const requestClose = () => {
    if (bankingQrOpen) {
      return;
    }
    onClose();
  };

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <button
        type="button"
        aria-label="Close cart"
        className="absolute inset-0 bg-black/50"
        onClick={requestClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cart"
        className="absolute inset-x-0 bottom-0 flex h-[100dvh] max-h-[100dvh] flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-2xl"
      >
        <div className="shrink-0 border-b border-line">
          <div className="relative flex justify-center px-3 pt-3 pb-1">
            <div className="h-1 w-10 rounded-full bg-[#555]" aria-hidden="true" />
            <button
              type="button"
              onClick={requestClose}
              className="absolute right-2 top-1.5 rounded-lg p-2 text-content-muted hover:bg-surface-input hover:text-content"
              aria-label="Close"
            >
              <MdClose size={20} />
            </button>
          </div>
          <div className="px-4 pb-2">
            <h2 className="text-base font-semibold text-content">Cart</h2>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-hide">
          <CustomerLookup />
          <RewardSelector />
          <hr className="border-surface-hover border-t-2" />
          <CartInfo />
          <hr className="border-surface-hover border-t-2" />
          <Bill
            ref={billRef}
            inDrawer
            onOrderComplete={onClose}
            onBankingQrChange={setBankingQrOpen}
          />
        </div>

        <div
          className="shrink-0 border-t border-line bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        >
          {v2UiEnabled ? (
            <>
              <OrderTypePicker />
              <PaymentButtons
                onPay={(method) => billRef.current?.handlePayWithMethod(method)}
                onNotPay={() => billRef.current?.handlePlaceOrder()}
                onShowQr={() => billRef.current?.handleShowQr()}
                disabled={cartEmpty}
                loading={loading}
              />
            </>
          ) : (
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => billRef.current?.handlePrintReceipt()}
                className="min-h-[48px] rounded-lg bg-[#025cca] px-4 py-3 text-base font-semibold text-content transition-colors hover:bg-[#0248a3]"
              >
                Print Receipt
              </button>
              <button
                type="button"
                onClick={() => billRef.current?.handlePlaceOrder()}
                disabled={cartEmpty || loading}
                className="min-h-[48px] rounded-lg bg-brand px-4 py-3 text-base font-semibold text-content transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Placing Order..." : "Place Order"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

CartDrawer.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default CartDrawer;
