import { useState } from "react";
import type { ReactElement } from "react";
import { MdDelete } from "react-icons/md";
import OrderAddItemsModal from "@/components/orders/OrderAddItemsModal";
import BackButton from "@/components/shared/BackButton";
import BankingQrModal from "@/components/v2/BankingQrModal";
import { ORDER_STATUS } from "@/constants/order";
import type { OrderStatus } from "@/constants/order";
import { resolveStoreBankQrSrc } from "@/constants/storeBankQr";
import { useAppSelector } from "@/redux/hooks";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import type { Order } from "@/types/order";
import { getOrderDisplayTotal } from "@/utils";
import { BillSummary } from "./BillSummary";
import { CouponPicker } from "./CouponPicker";
import { CustomerPicker } from "./CustomerPicker";
import { AppliedPromotionsPanel, AppliedRewardPanel } from "./DiscountPanels";
import { OrderHistory } from "./OrderHistory";
import { OrderLines } from "./OrderLines";
import { PaymentActions } from "./PaymentActions";
import { CreatedByPanel, CustomerPanel } from "./PeoplePanels";
import { RewardPicker } from "./RewardPicker";
import { useOrderActions } from "./useOrderActions";
import { useOrderCoupon } from "./useOrderCoupon";
import { useOrderCustomer } from "./useOrderCustomer";
import type { OrderData } from "./useOrderData";
import { useOrderEditor } from "./useOrderEditor";
import { VendorPicker } from "./VendorPicker";

const DELETABLE_STATUSES: OrderStatus[] = [ORDER_STATUS.PENDING, ORDER_STATUS.CANCELLED];

interface OrderViewProps {
  order: Order;
  data: OrderData;
}

export const OrderView = ({ order, data }: OrderViewProps): ReactElement => {
  const { isSaving, customerRewards } = data;
  const { canManageStore } = useAuthRole();
  const activeStore = useAppSelector((state) => state.store.activeStore);
  const actions = useOrderActions(order, data);
  const coupon = useOrderCoupon(order, data.saveOrder);
  const customer = useOrderCustomer(order, data);
  const editor = useOrderEditor(order, data.saveItems);
  const [isQrOpen, setIsQrOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#0f0f0f] p-4 sm:p-6 pb-20">
      <div className="flex items-start flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div className="flex items-center gap-4 w-full sm:w-auto">
          <BackButton />
          <div className="min-w-0 flex-1">
            <h1 className="text-content text-xl sm:text-2xl font-bold truncate">Order Details</h1>
            <p className="text-content-muted text-xs sm:text-sm truncate">Order #{order._id}</p>
          </div>
        </div>

        <div className="flex flex-col gap-4 w-full">
          <VendorPicker
            vendor={actions.vendor}
            savedVendor={order.thirdPartyVendor}
            disabled={isSaving}
            onChange={actions.setVendor}
            onSave={() => void actions.update()}
          />
          <CouponPicker
            coupon={coupon.coupon}
            promotions={data.promotions}
            isLoading={data.isLoadingPromotions}
            disabled={isSaving}
            onApply={(promotion) => void coupon.apply(promotion)}
            onRemove={() => void coupon.remove()}
          />
          <CustomerPicker
            customer={order.customer}
            progress={customerRewards?.progress}
            disabled={isSaving}
            onAssign={(customerId) => void customer.assign(customerId)}
            onCreate={customer.create}
            onRemove={() => void customer.remove()}
          />
          {order.customer && (
            <RewardPicker
              appliedReward={order.appliedReward}
              rewards={customerRewards?.rewards ?? []}
              isLoading={data.isLoadingRewards}
              isOpen={customer.isRewardListOpen}
              disabled={isSaving}
              onToggle={customer.toggleRewardList}
              onApply={(reward) => void customer.applyReward(reward)}
              onRemove={() => void customer.removeReward()}
            />
          )}
          <PaymentActions
            order={order}
            disabled={isSaving}
            onUpdate={(orderStatus, paymentMethod) => void actions.update(orderStatus, paymentMethod)}
            onShowQr={() => setIsQrOpen(true)}
          />
          {canManageStore && DELETABLE_STATUSES.includes(order.orderStatus) && (
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => void actions.remove()}
                disabled={isSaving}
                className="px-4 py-2 bg-red-700 text-white rounded-md font-medium hover:bg-red-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-xs flex items-center justify-center gap-1.5 border border-red-600"
                title="Delete Order (Admin Only)"
              >
                <MdDelete size={14} />
                Delete Order (Admin)
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <OrderLines editor={editor} disabled={isSaving} />
        </div>

        <div className="space-y-6">
          {order.customer && <CustomerPanel customer={order.customer} progress={customerRewards?.progress} />}
          {order.appliedReward?.rewardProgram && <AppliedRewardPanel reward={order.appliedReward} />}
          {order.appliedPromotions && order.appliedPromotions.length > 0 && (
            <AppliedPromotionsPanel promotions={order.appliedPromotions} />
          )}
          <BillSummary order={order} />
          {order.createdBy?.userName && <CreatedByPanel userName={order.createdBy.userName} />}
          {order.orderHistory && order.orderHistory.length > 0 && <OrderHistory entries={order.orderHistory} />}
        </div>
      </div>

      {editor.isAddingItems && <OrderAddItemsModal onClose={editor.closeAddItems} onAddItem={editor.addItem} />}

      <BankingQrModal
        isOpen={isQrOpen}
        amount={getOrderDisplayTotal(order) as number}
        qrSrc={resolveStoreBankQrSrc(activeStore) as string}
        storeName={activeStore?.name || ""}
        bankName={activeStore?.bankName || ""}
        bankAccountNumber={activeStore?.bankAccountNumber || ""}
        bankAccountName={activeStore?.bankAccountName || ""}
        onClose={() => setIsQrOpen(false)}
      />
    </div>
  );
};
