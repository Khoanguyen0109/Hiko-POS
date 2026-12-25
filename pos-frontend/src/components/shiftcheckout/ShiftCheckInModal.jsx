import { useEffect, useState } from "react";
import { skipToken } from "@reduxjs/toolkit/query/react";
import { enqueueSnackbar } from "notistack";
import PropTypes from "prop-types";
import { MdLogin } from "react-icons/md";
import BottomSheet from "../shared/BottomSheet";
import {
  useSubmitShiftCheckInMutation,
  useGetMyShiftCheckoutsTodayQuery,
} from "../../redux/api/endpoints";
import FullScreenLoader from "../shared/FullScreenLoader";
import { formatVND } from "@/shared/lib/money";

const ShiftCheckInModal = ({
  isOpen,
  onClose,
  scheduleId,
  memberId,
  memberName,
  shiftName,
  refreshDate,
  onSuccess,
}) => {
  const [submitCheckIn, { isLoading: checkInLoading }] =
    useSubmitShiftCheckInMutation();
  const { refetch: refetchMyShifts } = useGetMyShiftCheckoutsTodayQuery(
    refreshDate ? { date: refreshDate } : skipToken
  );

  const [openingCash, setOpeningCash] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (isOpen) {
      setOpeningCash("");
      setNotes("");
    }
  }, [isOpen, scheduleId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const amount = parseFloat(openingCash);
    if (Number.isNaN(amount) || amount < 0) {
      enqueueSnackbar("Enter a valid opening cash amount", { variant: "warning" });
      return;
    }

    try {
      await submitCheckIn({
        scheduleId,
        memberId: memberId || undefined,
        openingCash: amount,
        notes: notes.trim(),
      }).unwrap();

      enqueueSnackbar("Checked in — opening cash recorded", {
        variant: "success",
      });
      if (refreshDate) {
        await refetchMyShifts();
      }
      onSuccess?.();
      onClose();
    } catch (error) {
      enqueueSnackbar(error?.data || error || "Failed to check in", { variant: "error" });
    }
  };

  const title = (
    <div className="flex items-center gap-2">
      <MdLogin className="text-[#10B981]" size={22} />
      <div>
        <h2 className="text-lg font-semibold text-content">Check in</h2>
        {shiftName && (
          <p className="text-sm text-content-muted">
            {shiftName}
            {memberName && ` · ${memberName}`}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <>
      {checkInLoading && <FullScreenLoader />}

      <BottomSheet
        isOpen={isOpen}
        onClose={onClose}
        title={title}
        size="md"
        bodyClassName="p-4 sm:p-6"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm text-content-muted">
            Count the cash in the drawer before your shift starts and enter the
            total below.
          </p>

          <div>
            <label className="block text-sm text-content-muted mb-1">
              Opening cash (VND)
            </label>
            <input
              type="number"
              min="0"
              step="1000"
              value={openingCash}
              onChange={(e) => setOpeningCash(e.target.value)}
              className="w-full bg-surface-raised border border-[#383838] rounded-lg px-3 py-2 text-content text-lg"
              required
              autoFocus
            />
            {openingCash !== "" && !Number.isNaN(parseFloat(openingCash)) && (
              <p className="text-xs text-content-muted mt-1">
                {formatVND(parseFloat(openingCash) || 0)}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm text-content-muted mb-1">
              Notes (optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full bg-surface-raised border border-[#383838] rounded-lg px-3 py-2 text-content resize-none"
              placeholder="e.g. float from previous shift"
            />
          </div>

          <button
            type="submit"
            disabled={checkInLoading}
            className="w-full py-3 bg-[#10B981] text-white font-semibold rounded-lg hover:bg-[#059669] disabled:opacity-50"
          >
            Confirm check-in
          </button>
        </form>
      </BottomSheet>
    </>
  );
};

ShiftCheckInModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  scheduleId: PropTypes.string,
  memberId: PropTypes.string,
  memberName: PropTypes.string,
  shiftName: PropTypes.string,
  refreshDate: PropTypes.string,
  onSuccess: PropTypes.func,
};

export default ShiftCheckInModal;
