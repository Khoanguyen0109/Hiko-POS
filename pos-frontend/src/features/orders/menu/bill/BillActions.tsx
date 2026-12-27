import OrderTypePicker from "@/features/orders/menu/OrderTypePicker";
import PaymentButtons from "@/features/orders/menu/PaymentButtons";
import { ORDER_STATUS } from "@/constants/order";
import type { OrderStatus, PaymentMethod } from "@/types/order";

export interface BillActionsProps {
  inDrawer: boolean;
  v2UiEnabled: boolean;
  cartEmpty: boolean;
  loading: boolean;
  onPlaceOrder: (options?: { paymentMethod?: PaymentMethod; orderStatus?: OrderStatus }) => void;
  onPrintReceipt: () => void;
  onShowQr: () => void;
}

/** The pay buttons for the v2 UI, or the print/place buttons for the old one; neither shows inside the drawer. */
const BillActions = ({
  inDrawer,
  v2UiEnabled,
  cartEmpty,
  loading,
  onPlaceOrder,
  onPrintReceipt,
  onShowQr,
}: BillActionsProps): JSX.Element | null => {
  if (inDrawer) return null;

  if (v2UiEnabled) {
    return (
      <div className="px-5 mt-4 pb-5">
        <OrderTypePicker />
        <PaymentButtons
          onPay={(method: PaymentMethod) => onPlaceOrder({ paymentMethod: method, orderStatus: ORDER_STATUS.COMPLETED })}
          onNotPay={() => onPlaceOrder()}
          onShowQr={onShowQr}
          disabled={cartEmpty}
          loading={loading}
        />
        <button
          type="button"
          onClick={onPrintReceipt}
          className="mt-3 hidden min-h-[48px] w-full rounded-lg bg-surface-input px-4 py-3 text-sm font-semibold text-content transition-colors hover:bg-line md:block"
        >
          Print Receipt
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 px-5 mt-4 pb-5">
      <button
        type="button"
        onClick={onPrintReceipt}
        className="bg-[#025cca] px-4 py-3 w-full rounded-lg text-content font-semibold text-lg hover:bg-[#0248a3] transition-colors min-h-[48px]"
      >
        Print Receipt
      </button>
      <button
        type="button"
        onClick={() => onPlaceOrder()}
        disabled={cartEmpty || loading}
        className="bg-brand px-4 py-3 w-full rounded-lg text-content font-semibold text-lg hover:bg-brand-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-h-[48px]"
      >
        {loading ? "Placing Order..." : "Place Order"}
      </button>
    </div>
  );
};

export default BillActions;
