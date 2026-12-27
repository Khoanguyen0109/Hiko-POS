import type { ReactElement } from "react";
import { MdDelete, MdEdit, MdViewDay } from "react-icons/md";
import EmptyState from "@/components/shared/EmptyState";
import { formatVND } from "@/shared/lib/money";
import type { DayShiftCheckout } from "@/types/shiftCheckout";
import { getTotalBill } from "./checkoutTotals";
import { CheckoutStatusBadge } from "./ShiftCheckoutUi";

const thClass = "px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-content-muted";
const tdClass = "px-4 py-3 text-sm text-content";

interface DayCheckoutRowProps {
  checkout: DayShiftCheckout;
  canEditCheckout: boolean;
  canDeleteCheckout: boolean;
  onEdit: (checkout: DayShiftCheckout) => void;
  onDelete: (checkout: DayShiftCheckout) => void;
  deleteLoading: boolean;
}

const DayCheckoutRow = ({
  checkout,
  canEditCheckout,
  canDeleteCheckout,
  onEdit,
  onDelete,
  deleteLoading,
}: DayCheckoutRowProps): ReactElement => {
  const cashOk = checkout.cashDifference === 0;
  const bankingOk = checkout.bankingDifference === 0;

  return (
    <tr className="bg-surface-raised transition-colors hover:bg-surface-input">
      <td className={`${tdClass} sticky left-0 z-[1] bg-surface-raised shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)]`}>
        <span className="font-medium">{checkout.member?.name ?? "—"}</span>
      </td>
      <td className={tdClass}>
        <span className="font-medium">{checkout.shiftTemplate?.name}</span>
        <span className="mt-0.5 block text-xs text-content-subtle">
          {checkout.shiftTemplate?.startTime} – {checkout.shiftTemplate?.endTime}
        </span>
      </td>
      <td className={tdClass}>
        <span className="font-semibold text-content">{formatVND(getTotalBill(checkout))}</span>
        <span className="block text-xs text-content-subtle">{checkout.orderCount ?? 0} orders</span>
      </td>
      <td className={tdClass}>
        <span className="text-brand">{formatVND(checkout.expectedCash)}</span>
        <span className="block text-xs text-content-subtle">{formatVND(checkout.expectedBanking)} banking</span>
      </td>
      <td className={tdClass}>
        <span>{formatVND(checkout.countedCash)}</span>
        <span className="block text-xs text-content-subtle">{formatVND(checkout.countedBanking)} banking</span>
      </td>
      <td className={tdClass}>
        <span className={cashOk ? "text-green-400" : "text-amber-400"}>
          {cashOk ? "Match" : formatVND(checkout.cashDifference)}
        </span>
        <span className={`block text-xs ${bankingOk ? "text-green-400/80" : "text-amber-400/80"}`}>
          {bankingOk ? "Match" : formatVND(checkout.bankingDifference)}
        </span>
      </td>
      <td className={tdClass}>
        <CheckoutStatusBadge status={checkout.status} />
      </td>
      <td className={`${tdClass} max-w-[180px] truncate`}>{checkout.notes ?? "—"}</td>
      {canEditCheckout || canDeleteCheckout ? (
        <td className={`${tdClass} text-right`}>
          <div className="flex items-center justify-end gap-1">
            {canEditCheckout ? (
              <button
                type="button"
                onClick={() => onEdit(checkout)}
                className="rounded-lg p-2 text-brand transition-colors hover:bg-brand-20"
                title="View / edit"
                aria-label="View or edit checkout"
              >
                <MdEdit size={18} />
              </button>
            ) : null}
            {canDeleteCheckout ? (
              <button
                type="button"
                onClick={() => onDelete(checkout)}
                disabled={deleteLoading}
                className="rounded-lg p-2 text-red-400 transition-colors hover:bg-red-900/20 disabled:opacity-50"
                title="Delete checkout"
                aria-label="Delete checkout"
              >
                <MdDelete size={18} />
              </button>
            ) : null}
          </div>
        </td>
      ) : null}
    </tr>
  );
};

interface DayCheckoutTableProps {
  checkouts: DayShiftCheckout[];
  canEditCheckout: boolean;
  canDeleteCheckout: boolean;
  onEdit: (checkout: DayShiftCheckout) => void;
  onDelete: (checkout: DayShiftCheckout) => void;
  deleteLoading: boolean;
}

/** The day's submitted checkouts, with its own empty state. */
export const DayCheckoutTable = ({
  checkouts,
  canEditCheckout,
  canDeleteCheckout,
  onEdit,
  onDelete,
  deleteLoading,
}: DayCheckoutTableProps): ReactElement => {
  if (checkouts.length === 0) {
    return (
      <EmptyState
        icon={MdViewDay}
        variant="rich"
        title="No checkouts yet"
        message="No shift checkouts have been submitted for this date."
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[960px] text-left">
        <thead className="bg-surface-input">
          <tr>
            <th className={`${thClass} sticky left-0 z-[2] bg-surface-input`}>Member</th>
            <th className={thClass}>Shift</th>
            <th className={thClass}>Total bill</th>
            <th className={thClass}>Expected</th>
            <th className={thClass}>Counted</th>
            <th className={thClass}>Diff</th>
            <th className={thClass}>Status</th>
            <th className={thClass}>Notes</th>
            {canEditCheckout ? <th className={`${thClass} text-right`}>Actions</th> : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {checkouts.map((checkout) => (
            <DayCheckoutRow
              key={checkout._id}
              checkout={checkout}
              canEditCheckout={canEditCheckout}
              canDeleteCheckout={canDeleteCheckout}
              onEdit={onEdit}
              onDelete={onDelete}
              deleteLoading={deleteLoading}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
};
