import { useEffect, useState } from "react";
import type { ReactElement } from "react";
import { useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import { MdSchedule, MdViewDay } from "react-icons/md";
import FeaturePageHeader from "@/components/shared/FeaturePageHeader";
import LoadingState from "@/components/shared/LoadingState";
import ShiftCheckInModal from "@/components/shiftcheckout/ShiftCheckInModal";
import ShiftCheckoutModal from "@/components/shiftcheckout/ShiftCheckoutModal";
import { DayCheckoutTable } from "@/components/shiftcheckout/DayCheckoutTable";
import { DaySummaryStrip } from "@/components/shiftcheckout/DaySummaryStrip";
import { MyShiftsList } from "@/components/shiftcheckout/MyShiftsList";
import { ShiftCheckoutDatePicker } from "@/components/shiftcheckout/ShiftCheckoutDatePicker";
import { SHIFT_CHECKOUT_TABS, useShiftCheckoutData } from "@/components/shiftcheckout/useShiftCheckoutData";
import type { DayShiftCheckout, MyShiftRow } from "@/types/shiftCheckout";

interface LocationState {
  scheduleId?: string;
  memberId?: string;
}

const ShiftCheckout = (): ReactElement => {
  const location = useLocation();
  const { _id: userId } = useSelector((state: { user: { _id: string } }) => state.user);

  const {
    activeTab,
    setActiveTab,
    showDayTab,
    activeDate,
    setActiveDate,
    selectedDate,
    canViewDay,
    canEditCheckout,
    canManage,
    isListLoading,
    sortedMyShifts,
    sortedDayCheckouts,
    daySummary,
    refetchMyShifts,
    refetchDay,
    deleteLoading,
    handleDeleteCheckout,
  } = useShiftCheckoutData();

  const [modalOpen, setModalOpen] = useState(false);
  const [checkInModalOpen, setCheckInModalOpen] = useState(false);
  const [selectedScheduleId, setSelectedScheduleId] = useState<string | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [selectedMemberName, setSelectedMemberName] = useState("");
  const [selectedShiftName, setSelectedShiftName] = useState("");

  useEffect(() => {
    document.title = "POS | Shift Checkout";
  }, []);

  useEffect(() => {
    const state = location.state as LocationState | null;
    const scheduleId = state?.scheduleId;
    if (scheduleId) {
      setSelectedScheduleId(scheduleId);
      setSelectedMemberId(state?.memberId ?? null);
      setModalOpen(true);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  const openCheckIn = (row: MyShiftRow): void => {
    const tpl = row.schedule?.shiftTemplate;
    setSelectedScheduleId(row.schedule._id);
    setSelectedMemberId(row.member?._id ?? null);
    setSelectedMemberName(row.member?.name ?? "");
    setSelectedShiftName(tpl?.name ?? tpl?.shortName ?? "Shift");
    setCheckInModalOpen(true);
  };

  const openCheckout = (scheduleId: string, memberId: string | null = null): void => {
    setSelectedScheduleId(scheduleId);
    setSelectedMemberId(memberId);
    setModalOpen(true);
  };

  const openCheckoutFromDay = (checkout: DayShiftCheckout): void => {
    const scheduleId = typeof checkout.schedule === "string" ? checkout.schedule : checkout.schedule?._id;
    const memberId = checkout.member?._id;
    if (scheduleId) openCheckout(String(scheduleId), memberId ? String(memberId) : null);
  };

  const tabs = [
    { id: SHIFT_CHECKOUT_TABS.MY_SHIFT, label: "All shifts", icon: MdSchedule },
    ...(showDayTab ? [{ id: SHIFT_CHECKOUT_TABS.DAY, label: "Day overview", icon: MdViewDay }] : []),
  ];

  return (
    <section className="min-h-[calc(100vh-80px)] bg-surface-raised pb-24">
      <FeaturePageHeader
        title="Shift checkout"
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={(tab: string) => setActiveTab(tab as typeof activeTab)}
      >
        <div className="max-w-xs">
          <ShiftCheckoutDatePicker value={activeDate} onChange={setActiveDate} />
        </div>
      </FeaturePageHeader>

      <div className="px-4 py-4 sm:px-6">
        {activeTab === SHIFT_CHECKOUT_TABS.DAY && canViewDay && sortedDayCheckouts.length > 0 ? (
          <DaySummaryStrip summary={daySummary} />
        ) : null}

        {isListLoading ? (
          <LoadingState message="Loading shifts..." />
        ) : activeTab === SHIFT_CHECKOUT_TABS.MY_SHIFT ? (
          <MyShiftsList
            rows={sortedMyShifts}
            userId={userId}
            onCheckIn={openCheckIn}
            onCheckout={openCheckout}
          />
        ) : (
          <DayCheckoutTable
            checkouts={sortedDayCheckouts}
            canEditCheckout={canEditCheckout}
            canDeleteCheckout={canManage}
            onEdit={openCheckoutFromDay}
            onDelete={(checkout) => void handleDeleteCheckout(checkout)}
            deleteLoading={deleteLoading}
          />
        )}
      </div>

      <ShiftCheckInModal
        isOpen={checkInModalOpen}
        onClose={() => {
          setCheckInModalOpen(false);
          setSelectedScheduleId(null);
          setSelectedMemberId(null);
          setSelectedMemberName("");
          setSelectedShiftName("");
        }}
        scheduleId={selectedScheduleId}
        memberId={selectedMemberId}
        memberName={selectedMemberName}
        shiftName={selectedShiftName}
        refreshDate={selectedDate}
        onSuccess={() => refetchMyShifts()}
      />

      <ShiftCheckoutModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSelectedScheduleId(null);
          setSelectedMemberId(null);
        }}
        scheduleId={selectedScheduleId}
        memberId={selectedMemberId}
        refreshDate={activeDate}
        canEditCheckout={canEditCheckout}
        onSuccess={() => {
          refetchMyShifts();
          if (activeTab === SHIFT_CHECKOUT_TABS.DAY && canViewDay) refetchDay();
        }}
      />
    </section>
  );
};

export default ShiftCheckout;
