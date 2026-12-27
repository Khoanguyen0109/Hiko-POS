import { useEffect, useState } from "react";
import type { ReactElement } from "react";
import { skipToken } from "@reduxjs/toolkit/query/react";
import FullScreenLoader from "@/components/shared/FullScreenLoader";
import { useGetMyShiftCheckoutsTodayQuery, useGetShiftCheckoutPreviewQuery } from "@/redux/api/endpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import type { ShiftCheckoutPreview, ShiftTotals } from "@/types/shiftCheckout";
import { getTotalBill } from "./checkoutTotals";
import { ShiftCheckoutForm } from "./ShiftCheckoutForm";
import { CheckoutFullDetail } from "./ShiftCheckoutUi";
import { SubmittedCheckout } from "./SubmittedCheckout";

interface ShiftCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  scheduleId?: string | null;
  /** The checkout of someone else; of the signed-in user without it. */
  memberId?: string | null;
  /** The day whose list of own shifts is loaded again. */
  refreshDate?: string;
  onSuccess?: () => void;
  canEditCheckout?: boolean;
}

const ShiftCheckoutModal = ({
  isOpen,
  onClose,
  scheduleId,
  memberId,
  refreshDate,
  onSuccess,
  canEditCheckout = false,
}: ShiftCheckoutModalProps): ReactElement => {
  const notify = useNotify();
  const previewQuery = useGetShiftCheckoutPreviewQuery(isOpen && scheduleId ? { scheduleId, memberId } : skipToken);
  const { refetch: refetchMyShifts } = useGetMyShiftCheckoutsTodayQuery(
    refreshDate ? { date: refreshDate } : skipToken
  );
  const [isEditing, setIsEditing] = useState(false);

  // Not `data`, which still holds the shift before while another one loads.
  const preview = previewQuery.currentData as ShiftCheckoutPreview | undefined;
  const isLoading = Boolean(previewQuery.isFetching) && !preview;
  const error: unknown = previewQuery.error;

  useEffect(() => {
    if (!isOpen) setIsEditing(false);
  }, [isOpen]);

  useEffect(() => {
    if (error) notify.error(error);
  }, [error, notify]);

  const checkout = preview?.existingCheckout ?? null;
  const checkIn = preview?.checkIn ?? null;
  const shift = preview?.schedule?.shiftTemplate;
  // A submitted checkout keeps the amounts that it was compared with.
  const totals = checkout ?? preview;
  const expected: ShiftTotals = {
    expectedCash: totals?.expectedCash ?? 0,
    expectedBanking: totals?.expectedBanking ?? 0,
    totalBill: getTotalBill(totals),
    orderCount: totals?.orderCount ?? 0,
  };

  const handleSaved = async (): Promise<void> => {
    onSuccess?.();
    if (refreshDate) await refetchMyShifts();
  };

  const handleDone = async (): Promise<void> => {
    setIsEditing(false);
    await previewQuery.refetch();
  };

  let content: ReactElement;
  if (checkout && !isEditing) {
    content = (
      <SubmittedCheckout
        checkout={checkout}
        checkIn={checkIn}
        onEdit={canEditCheckout ? () => setIsEditing(true) : undefined}
        onClose={onClose}
      />
    );
  } else if (checkout || preview?.canManage) {
    content = (
      <ShiftCheckoutForm
        key={`${scheduleId}:${memberId}:${checkout?._id}`}
        scheduleId={scheduleId}
        memberId={memberId}
        checkout={checkout}
        checkIn={checkIn}
        expected={expected}
        onCancel={() => setIsEditing(false)}
        onSaved={handleSaved}
        onDone={handleDone}
      />
    );
  } else {
    content = (
      <div className="space-y-4">
        <CheckoutFullDetail checkIn={checkIn} {...expected} />
        <p className="py-4 text-center text-sm text-content-muted">Checkout not submitted yet.</p>
      </div>
    );
  }

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div>
          <h2 className="text-lg font-semibold text-content">
            {checkout && !isEditing ? "Checkout details" : "Shift checkout"}
          </h2>
          {shift ? (
            <p className="text-sm text-content-muted">
              {shift.name} · {shift.startTime} – {shift.endTime}
              {preview?.member?.name ? (
                <span className="mt-0.5 block text-content">Staff: {preview.member.name}</span>
              ) : null}
            </p>
          ) : null}
        </div>
      }
      size="md"
      bodyClassName="p-4 sm:p-6"
    >
      {isLoading ? <FullScreenLoader /> : null}
      {content}
    </BottomSheet>
  );
};

export default ShiftCheckoutModal;
