import type { ReactElement } from "react";
import { formatVND } from "@/shared/lib/money";
import type { Order } from "@/types/order";
import { getOrderDisplayTotal, getOrderRewardDiscount } from "@/utils";
import { SummaryPanel } from "./SummaryPanel";

interface AmountProps {
  label: string;
  amount: number;
}

const Amount = ({ label, amount }: AmountProps): ReactElement => (
  <div className="flex justify-between">
    <span className="text-content-muted">{label}</span>
    <span className="text-content">{formatVND(amount)}</span>
  </div>
);

interface DiscountProps extends AmountProps {
  /** Name of the promotion or program. */
  name: string | undefined;
  code?: string;
}

const Discount = ({ label, amount, name, code }: DiscountProps): ReactElement => (
  <div className="bg-green-900/10 rounded-md p-3 border border-green-500/20">
    <div className="flex justify-between items-center">
      <span className="text-green-400 font-medium">
        {label}
        {name && ` (${name})`}
      </span>
      <span className="text-green-400 font-semibold">-{formatVND(amount)}</span>
    </div>
    {code && (
      <div className="mt-2 text-sm text-content-muted">
        Code: <span className="text-green-300">{code}</span>
      </div>
    )}
  </div>
);

interface BillSummaryProps {
  order: Order;
}

export const BillSummary = ({ order }: BillSummaryProps): ReactElement => {
  const { subtotal, promotionDiscount = 0, tax = 0 } = order.bills ?? {};
  const rewardDiscount = getOrderRewardDiscount(order) as number;
  const promotion = order.appliedPromotions?.[0];

  return (
    <SummaryPanel title="Bill Summary">
      <div className="space-y-3">
        {subtotal != null && <Amount label="Subtotal" amount={subtotal} />}
        {promotionDiscount > 0 && (
          <Discount
            label="Promotion Discount"
            amount={promotionDiscount}
            name={promotion?.name}
            code={promotion?.code}
          />
        )}
        {rewardDiscount > 0 && (
          <Discount label="Reward Discount" amount={rewardDiscount} name={order.appliedReward?.rewardProgram?.name} />
        )}
        {tax > 0 && <Amount label="Tax" amount={tax} />}
        <hr className="border-line" />
        <div className="flex justify-between text-lg font-semibold">
          <span className="text-content">Total</span>
          <span className="text-brand">{formatVND(getOrderDisplayTotal(order) as number)}</span>
        </div>
      </div>
    </SummaryPanel>
  );
};
