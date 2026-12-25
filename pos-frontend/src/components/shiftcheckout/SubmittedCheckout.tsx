import type { ReactElement } from "react";
import { MdCheckCircle, MdEdit, MdWarning } from "react-icons/md";
import { cn } from "@/shared/lib/cn";
import type { ShiftCheckIn, ShiftCheckout } from "@/types/shiftCheckout";
import { SectionTitle } from "./SectionTitle";
import { CheckoutFullDetail, DiffPill } from "./ShiftCheckoutUi";

interface SubmittedCheckoutProps {
  checkout: ShiftCheckout;
  checkIn: ShiftCheckIn | null;
  /** Without it, the checkout cannot be edited. */
  onEdit?: () => void;
  onClose: () => void;
}

export const SubmittedCheckout = ({ checkout, checkIn, onEdit, onClose }: SubmittedCheckoutProps): ReactElement => {
  const isBalanced = checkout.status === "balanced";
  const StatusIcon = isBalanced ? MdCheckCircle : MdWarning;

  return (
    <div className="space-y-4">
      <div
        className={cn(
          "flex items-center gap-2 rounded-xl border px-4 py-3",
          isBalanced
            ? "border-green-800/50 bg-green-900/20 text-green-400"
            : "border-amber-800/50 bg-amber-900/20 text-amber-400"
        )}
      >
        <StatusIcon size={22} />
        <div>
          <p className="font-semibold capitalize">{checkout.status}</p>
          <p className="text-xs opacity-80">Checkout submitted</p>
        </div>
      </div>

      <CheckoutFullDetail checkout={checkout} checkIn={checkIn} />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <DiffPill label="Cash difference" value={checkout.cashDifference} />
        <DiffPill label="Banking difference" value={checkout.bankingDifference} />
      </div>

      {checkout.notes ? (
        <div className="rounded-lg border border-line bg-[#141414] p-3">
          <SectionTitle>Notes</SectionTitle>
          <p className="text-sm text-content">{checkout.notes}</p>
        </div>
      ) : null}

      <div className="flex gap-2">
        {onEdit ? (
          <button
            type="button"
            onClick={onEdit}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-line bg-surface-input py-3 font-semibold text-content transition-colors hover:bg-line"
          >
            <MdEdit size={18} />
            Edit checkout
          </button>
        ) : null}
        <button
          type="button"
          onClick={onClose}
          className="flex-1 rounded-lg bg-brand py-3 font-semibold text-content transition-colors hover:bg-brand-hover"
        >
          Done
        </button>
      </div>
    </div>
  );
};
