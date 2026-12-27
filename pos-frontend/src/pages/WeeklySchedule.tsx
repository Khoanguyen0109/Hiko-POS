import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import { MdAccessTime, MdPeople, MdPerson, MdSettings, MdStore } from "react-icons/md";
import AllStoresWeekGrid from "@/components/schedule/AllStoresWeekGrid";
import ByMemberView from "@/components/schedule/ByMemberView";
import { ExtraWorkSection } from "@/components/schedule/ExtraWorkSection";
import MemberAssignmentModal from "@/components/schedule/MemberAssignmentModal";
import MyScheduleView from "@/components/schedule/MyScheduleView";
import { ScheduleCalendarView } from "@/components/schedule/ScheduleCalendarView";
import { SCHEDULE_TAB, useWeeklyScheduleData } from "@/components/schedule/useWeeklyScheduleData";
import { WeekSummarySection } from "@/components/schedule/WeekSummarySection";
import WeekNavigator from "@/components/schedule/WeekNavigator";
import ExtraWorkModal from "@/components/extrawork/ExtraWorkModal";
import FeaturePageHeader from "@/components/shared/FeaturePageHeader";
import FullScreenLoader from "@/components/shared/FullScreenLoader";
import ScheduleViewSwitcher from "@/components/v2/ScheduleViewSwitcher";
import { ROUTES } from "@/constants";
import { SCHEDULE_VIEW_MODE } from "@/constants/schedule";
import { useV2Ui } from "@/hooks/useV2Ui";

const TAB_ICONS = { [SCHEDULE_TAB.BY_STORE]: MdStore, [SCHEDULE_TAB.BY_MEMBER]: MdPeople, [SCHEDULE_TAB.MY_SCHEDULE]: MdPerson };

const WeeklySchedule = (): ReactElement => {
  const { v2UiEnabled } = useV2Ui();
  const data = useWeeklyScheduleData(v2UiEnabled);

  const renderAllStoresGrid = (layoutClassName = ""): ReactElement => (
    <div className={layoutClassName}>
      <AllStoresWeekGrid
        stores={data.allStores.filter((s) => s.isActive !== false)}
        schedules={data.allMembersSchedules}
        shiftTemplates={data.activeShiftTemplates}
        members={data.members}
        weekDates={data.weekDates}
        activeStoreId={data.activeStoreId}
        onCellClick={data.handleCombinedCellClick}
        readOnly={!data.canManage}
      />
    </div>
  );

  const renderByStoreSchedule = (): ReactElement => {
    if (v2UiEnabled && data.scheduleViewMode === SCHEDULE_VIEW_MODE.FULL_WEEK) {
      return renderAllStoresGrid("overflow-x-auto");
    }
    if (v2UiEnabled && data.scheduleViewMode === SCHEDULE_VIEW_MODE.CALENDAR) {
      return (
        <ScheduleCalendarView
          weekDates={data.weekDates}
          schedules={data.allMembersSchedules}
          selectedDay={data.selectedCalendarDay}
          onSelectDay={data.setSelectedCalendarDay}
        />
      );
    }
    return renderAllStoresGrid();
  };

  return (
    <div className="min-h-screen bg-[#0f0f0f] pb-24 overflow-x-hidden">
      <FeaturePageHeader
        title="Weekly Schedule"
        actions={
          data.canManage ? (
            <>
              <button
                type="button"
                onClick={() => data.handleOpenExtraWorkModal()}
                className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-content transition-colors hover:bg-brand-hover sm:px-4 sm:text-sm"
              >
                <MdAccessTime size={16} />
                Log Extra Work
              </button>
              <Link
                to={ROUTES.SHIFT_TEMPLATES}
                className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-line bg-surface-input px-3 py-2 text-xs font-medium text-content transition-colors hover:bg-line sm:px-4 sm:text-sm"
              >
                <MdSettings size={16} />
                Templates
              </Link>
            </>
          ) : null
        }
      />

      <div className="px-4 sm:px-10 py-6 space-y-4">
        <WeekNavigator year={data.currentWeek.year} week={data.currentWeek.week} onWeekChange={data.handleWeekChange} />

        {v2UiEnabled && data.activeTab === SCHEDULE_TAB.BY_STORE ? <ScheduleViewSwitcher value={data.scheduleViewMode} onChange={data.setScheduleViewMode} /> : null}

        {data.tabs.length > 1 ? (
          <div className="flex gap-1 overflow-x-auto rounded-lg bg-[#141414] p-1 scrollbar-hide w-full sm:w-fit max-w-full">
            {data.tabs.map((tab) => {
              const Icon = TAB_ICONS[tab.key];
              const isActive = data.activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => data.setActiveTab(tab.key)}
                  className={`flex min-h-[40px] min-w-[5.5rem] flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors sm:flex-none ${
                    isActive ? "bg-surface-input text-brand shadow-sm" : "text-content-muted hover:bg-surface-input/60 hover:text-content"
                  }`}
                >
                  <Icon size={16} />
                  {tab.label}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="px-4 sm:px-10 pb-6">
        {data.activeTab === SCHEDULE_TAB.BY_STORE && (
          <>
            {data.isInitialByStoreLoad ? (
              <FullScreenLoader />
            ) : (
              <div className="space-y-6">
                {renderByStoreSchedule()}

                {!data.canManage && data.allMembersSchedules.length > 0 && <WeekSummarySection schedules={data.allMembersSchedules} />}

                {data.canManage && (
                  <ExtraWorkSection
                    isOrgAdmin={data.isOrgAdmin}
                    allStores={data.allStores}
                    filters={data.extraWorkFilters}
                    memberOptions={data.extraWorkFilterMemberOptions}
                    onFilterChange={data.handleFilterChange}
                    onClearFilters={data.clearFilters}
                    entries={data.extraWorkEntries}
                    loading={data.extraWorkLoading}
                    totalHours={data.totalHours}
                    totalPayment={data.totalPayment}
                    onLogNew={() => data.handleOpenExtraWorkModal()}
                    onDelete={(entry) => void data.handleDeleteExtraWork(entry)}
                  />
                )}
              </div>
            )}
          </>
        )}

        {data.activeTab === SCHEDULE_TAB.BY_MEMBER && data.canManage && <ByMemberView year={data.currentWeek.year} week={data.currentWeek.week} />}

        {data.activeTab === SCHEDULE_TAB.MY_SCHEDULE && !data.canManage && <MyScheduleView year={data.currentWeek.year} week={data.currentWeek.week} />}
      </div>

      <MemberAssignmentModal
        isOpen={data.showAssignmentModal}
        onClose={data.handleCloseModal}
        schedule={data.selectedSchedule}
        shiftTemplate={data.selectedShiftTemplate}
        store={data.selectedStore}
        onLogExtraWork={data.handleOpenExtraWorkModal}
      />

      <ExtraWorkModal isOpen={data.showExtraWorkModal} onClose={data.handleCloseExtraWorkModal} memberId={data.selectedMemberForExtraWork} date={data.selectedDate} />
    </div>
  );
};

export default WeeklySchedule;
