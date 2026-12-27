import type { ReactElement } from "react";
import { FaBan, FaMoneyBillWave } from "react-icons/fa";
import { MdAccountBalance, MdQrCode2 } from "react-icons/md";
import { ORDER_STATUS, PAYMENT_METHOD } from "@/constants/order";
import type { Order, OrderStatus, PaymentMethod } from "@/types/order";
import { ActionButton } from "./ActionButton";

interface PaymentActionsProps {
  order: Pick<Order, "orderStatus" | "paymentMethod">;
  disabled: boolean;
  onUpdate: (orderStatus: OrderStatus, paymentMethod?: PaymentMethod) => void;
  onShowQr: () => void;
}

/** A payment also completes the order. */
export const PaymentActions = ({ order, disabled, onUpdate, onShowQr }: PaymentActionsProps): ReactElement => {
  const isCancelled = order.orderStatus === ORDER_STATUS.CANCELLED;
  const isPaidWith = (method: PaymentMethod): boolean =>
    order.paymentMethod === method && order.orderStatus === ORDER_STATUS.COMPLETED;

  return (
    <div className="flex flex-col gap-2">
      <label className="text-content-muted text-xs font-medium">Quick Actions (Payment & Status)</label>
      <div className="flex flex-wrap gap-2">
        <ActionButton
          color="green"
          isActive={isPaidWith(PAYMENT_METHOD.CASH)}
          disabled={disabled}
          onClick={() => onUpdate(ORDER_STATUS.COMPLETED, PAYMENT_METHOD.CASH)}
        >
          <FaMoneyBillWave size={14} />
          Cash Payment
        </ActionButton>
        <ActionButton
          color="blue"
          isActive={isPaidWith(PAYMENT_METHOD.BANKING)}
          disabled={disabled}
          onClick={() => onUpdate(ORDER_STATUS.COMPLETED, PAYMENT_METHOD.BANKING)}
        >
          <MdAccountBalance size={14} />
          Banking
        </ActionButton>
        {!isCancelled && (
          <ActionButton color="brand" disabled={disabled} onClick={onShowQr}>
            <MdQrCode2 size={14} />
            Show QR
          </ActionButton>
        )}
        <ActionButton
          color="red"
          isActive={isCancelled}
          disabled={disabled}
          onClick={() => onUpdate(ORDER_STATUS.CANCELLED)}
        >
          <FaBan size={14} />
          Cancel Order
        </ActionButton>
      </div>
    </div>
  );
};
