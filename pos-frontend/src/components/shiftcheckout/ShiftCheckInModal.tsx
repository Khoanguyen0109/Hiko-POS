import type { ReactElement } from "react";
import { skipToken } from "@reduxjs/toolkit/query/react";
import { useWatch } from "react-hook-form";
import { MdLogin } from "react-icons/md";
import FullScreenLoader from "@/components/shared/FullScreenLoader";
import { useGetMyShiftCheckoutsTodayQuery, useSubmitShiftCheckInMutation } from "@/redux/api/endpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { formatVND } from "@/shared/lib/money";
import { FormSheet, NumberField, TextareaField, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import { CASH_STEP } from "./cashAmount";
import { EMPTY_CHECK_IN, shiftCheckInSchema } from "./shiftCheckInSchema";
import type { ShiftCheckInFormInput, ShiftCheckInFormValues } from "./shiftCheckInSchema";

const FIELD_STYLES: FieldStyles = {
  label: "mb-1",
  requiredMark: "hidden",
  control: "bg-surface-raised px-3",
};

interface ShiftCheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
  scheduleId?: string | null;
  /** Checks in someone else; the signed-in user without it. */
  memberId?: string | null;
  memberName?: string;
  shiftName?: string;
  /** The day whose list of own shifts is loaded again. */
  refreshDate?: string;
  onSuccess?: () => void;
}

const ShiftCheckInModal = ({
  isOpen,
  onClose,
  scheduleId,
  memberId,
  memberName,
  shiftName,
  refreshDate,
  onSuccess,
}: ShiftCheckInModalProps): ReactElement => {
  const notify = useNotify();
  const [submitCheckIn, { isLoading }] = useSubmitShiftCheckInMutation();
  const { refetch: refetchMyShifts } = useGetMyShiftCheckoutsTodayQuery(
    refreshDate ? { date: refreshDate } : skipToken
  );
  const form = useZodForm(shiftCheckInSchema, { defaultValues: EMPTY_CHECK_IN });
  const openingCash = useWatch({ control: form.control, name: "openingCash" });
  const amount = parseFloat(openingCash);

  const handleSubmit = async (values: ShiftCheckInFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      await submitCheckIn({ scheduleId, memberId: memberId || undefined, ...values }).unwrap();
      notify.success("Checked in — opening cash recorded");
      if (refreshDate) await refetchMyShifts();
      onSuccess?.();
      sheet.close();
    } catch (error) {
      notify.error(error, "Failed to check in");
    }
  };

  return (
    <>
      {isLoading ? <FullScreenLoader /> : null}

      <FormSheet
        form={form}
        recordKey={scheduleId ? `check-in:${scheduleId}:${memberId ?? ""}` : null}
        onSubmit={handleSubmit}
        isOpen={isOpen}
        onClose={onClose}
        title={
          <div className="flex items-center gap-2">
            <MdLogin className="text-emerald-500" size={22} />
            <div>
              <h2 className="text-lg font-semibold text-content">Check in</h2>
              {shiftName ? (
                <p className="text-sm text-content-muted">
                  {shiftName}
                  {memberName ? ` · ${memberName}` : null}
                </p>
              ) : null}
            </div>
          </div>
        }
        size="md"
        fieldStyles={FIELD_STYLES}
        className="space-y-4"
        footer={({ submitProps }) => (
          <button
            {...submitProps}
            className="w-full py-3 bg-emerald-500 text-white font-semibold rounded-lg hover:bg-emerald-600 disabled:opacity-50"
          >
            Confirm check-in
          </button>
        )}
      >
        <p className="text-sm text-content-muted">
          Count the cash in the drawer before your shift starts and enter the total below.
        </p>
        <NumberField<ShiftCheckInFormInput>
          name="openingCash"
          label="Opening cash (VND)"
          hint={Number.isNaN(amount) ? undefined : formatVND(amount)}
          inputMode="numeric"
          min="0"
          step={CASH_STEP}
          styles={{ control: "text-lg" }}
          required
          autoFocus
        />
        <TextareaField<ShiftCheckInFormInput>
          name="notes"
          label="Notes (optional)"
          placeholder="e.g. float from previous shift"
          rows={2}
          styles={{ control: "resize-none" }}
        />
      </FormSheet>
    </>
  );
};

export default ShiftCheckInModal;
