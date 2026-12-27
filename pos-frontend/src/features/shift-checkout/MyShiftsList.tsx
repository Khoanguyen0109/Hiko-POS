import type { ReactElement } from "react";
import { MdAccountBalanceWallet } from "react-icons/md";
import EmptyState from "@/components/shared/EmptyState";
import type { MyShiftRow } from "@/types/shiftCheckout";
import ShiftCheckoutCard from "./ShiftCheckoutCard";

interface MyShiftsListProps {
  rows: MyShiftRow[];
  userId: string;
  onCheckIn: (row: MyShiftRow) => void;
  onCheckout: (scheduleId: string, memberId: string | null) => void;
}

/** The signed-in user's shifts for the day, each as a card with its check-in and checkout actions. */
export const MyShiftsList = ({ rows, userId, onCheckIn, onCheckout }: MyShiftsListProps): ReactElement => {
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={MdAccountBalanceWallet}
        variant="rich"
        title="No shifts today"
        message="No shifts are scheduled for this date."
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      {rows.map((row) => {
        const tpl = row.schedule?.shiftTemplate;
        const checkout = row.checkout;
        const memberId = row.member?._id;
        const isOwnShift = row.isOwnShift ?? String(memberId) === String(userId);
        const isCheckedIn = row.checkInStatus === "checked_in";
        const rowKey = memberId ? `${row.schedule._id}-${memberId}` : row.schedule._id;

        return (
          <ShiftCheckoutCard
            key={rowKey}
            shiftName={tpl?.name ?? tpl?.shortName ?? "Shift"}
            memberName={row.member?.name}
            startTime={tpl?.startTime}
            endTime={tpl?.endTime}
            shiftColor={tpl?.color}
            isOwnShift={isOwnShift}
            checkInStatus={row.checkInStatus}
            checkoutStatus={row.checkoutStatus}
            checkIn={row.checkIn}
            checkout={checkout}
            expectedPreview={row.expectedPreview}
            showCheckInButton={isOwnShift && !isCheckedIn}
            checkoutDisabled={isOwnShift && !isCheckedIn && !checkout}
            checkoutLabel={isOwnShift && !checkout ? "Check out" : "View details"}
            onCheckIn={() => onCheckIn(row)}
            onCheckout={() => onCheckout(row.schedule._id, memberId ?? null)}
          />
        );
      })}
    </div>
  );
};
