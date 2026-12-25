import PropTypes from "prop-types";
import { MdPayments, MdAccountBalance, MdMoneyOff, MdQrCode2 } from "react-icons/md";
import { PAYMENT_METHOD } from "@/constants/order";

const PaymentButtons = ({ onPay, onNotPay, onShowQr, disabled, loading }) => {
  return (
    <div className="mt-3 flex flex-col gap-2">
      <button
        type="button"
        onClick={onShowQr}
        disabled={disabled}
        className="flex min-h-[32px] w-full items-center justify-center gap-1.5 rounded-md border border-[#343434] bg-[#1a1a1a] px-3 text-xs font-semibold text-[#f5f5f5] transition-colors hover:bg-[#262626] disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]"
      >
        <MdQrCode2 size={16} />
        Show QR
      </button>
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onPay(PAYMENT_METHOD.CASH)}
          disabled={disabled || loading}
          className="flex min-h-[32px] items-center justify-center gap-1.5 rounded-md bg-brand px-2 text-xs font-semibold text-[#f5f5f5] transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]"
        >
          <MdPayments size={16} />
          {loading ? "..." : "Cash"}
        </button>
        <button
          type="button"
          onClick={() => onPay(PAYMENT_METHOD.BANKING)}
          disabled={disabled || loading}
          className="flex min-h-[32px] items-center justify-center gap-1.5 rounded-md bg-[#025cca] px-2 text-xs font-semibold text-[#f5f5f5] transition-colors hover:bg-[#0248a3] disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]"
        >
          <MdAccountBalance size={16} />
          {loading ? "..." : "Banking"}
        </button>
        <button
          type="button"
          onClick={onNotPay}
          disabled={disabled || loading}
          className="flex min-h-[32px] items-center justify-center gap-1.5 rounded-md bg-[#262626] px-2 text-xs font-semibold text-[#f5f5f5] transition-colors hover:bg-[#343434] disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]"
        >
          <MdMoneyOff size={16} />
          {loading ? "..." : "Not Pay"}
        </button>
      </div>
    </div>
  );
};

PaymentButtons.propTypes = {
  onPay: PropTypes.func.isRequired,
  onNotPay: PropTypes.func.isRequired,
  onShowQr: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  loading: PropTypes.bool,
};

PaymentButtons.defaultProps = {
  disabled: false,
  loading: false,
};

export default PaymentButtons;
