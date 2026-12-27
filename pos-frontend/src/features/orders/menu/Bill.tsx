import { forwardRef } from "react";
import type { ComponentType, Ref } from "react";
import BillActions from "./bill/BillActions";
import BillTotals from "./bill/BillTotals";
import { useBillData } from "./bill/useBillData";
import type { BillHandle } from "./bill/useBillData";
import BankingQrModal from "@/features/orders/menu/BankingQrModal";
import UntypedInvoice from "../invoice/Invoice";
import UntypedThermalReceiptTemplate from "../print/ThermalReceiptTemplate";
import CouponSelector from "./CouponInput";

export interface BillProps {
  onOrderComplete?: () => void;
  inDrawer?: boolean;
  onBankingQrChange?: (open: boolean) => void;
}

/** Untyped (`.jsx`) components; TypeScript does not infer props through their `forwardRef`/`PropTypes`. */
const ThermalReceiptTemplate = UntypedThermalReceiptTemplate as ComponentType<{
  ref?: Ref<unknown>;
  orderData: Record<string, unknown>;
}>;
const Invoice = UntypedInvoice as ComponentType<{ orderInfo: unknown; setShowInvoice: (show: boolean) => void }>;

const Bill = forwardRef<BillHandle, BillProps>(({ onOrderComplete, inDrawer = false, onBankingQrChange }, ref) => {
  const data = useBillData(ref, { onOrderComplete, onBankingQrChange });

  return (
    <>
      {/* Hidden thermal receipt template */}
      <div style={{ display: "none" }}>
        <ThermalReceiptTemplate ref={data.thermalReceiptRef} orderData={data.thermalReceiptData} />
      </div>

      <BillTotals
        appliedCouponName={data.appliedCoupon?.name ?? null}
        discount={data.discount}
        appliedReward={data.appliedReward}
        rewardDiscount={data.rewardDiscount}
        cartItemCount={data.cartItemCount}
        totalWithReward={data.totalWithReward}
      />

      <div className="px-5 mt-4">
        <CouponSelector />
      </div>

      <BillActions
        inDrawer={inDrawer}
        v2UiEnabled={data.v2UiEnabled}
        cartEmpty={data.cartItemCount === 0}
        loading={data.loading}
        onPlaceOrder={data.handlePlaceOrder}
        onPrintReceipt={data.handlePrintReceipt}
        onShowQr={data.openBankingQr}
      />

      {!data.v2UiEnabled && data.showInvoice && <Invoice orderInfo={data.orderInfo} setShowInvoice={data.setShowInvoice} />}

      <BankingQrModal
        isOpen={Boolean(data.bankingQr)}
        amount={data.bankingQr?.amount ?? 0}
        qrSrc={data.bankQrSrc}
        storeName={data.activeStore?.name || ""}
        bankName={data.activeStore?.bankName || ""}
        bankAccountNumber={data.activeStore?.bankAccountNumber || ""}
        bankAccountName={data.activeStore?.bankAccountName || ""}
        onClose={data.closeBankingQr}
      />
    </>
  );
});

Bill.displayName = "Bill";

export default Bill;
