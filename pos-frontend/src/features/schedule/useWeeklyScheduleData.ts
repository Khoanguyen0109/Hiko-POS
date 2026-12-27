import { useCallback, useEffect, useMemo, useState } from "react";
import {
  useDeleteExtraWorkMutation,
  useGetActiveShiftTemplatesAllStoresQuery,
  useGetAllExtraWorkAllStoresQuery,
  useGetAllExtraWorkQuery,
  useGetAllMembersQuery,
  useGetAllMembersWeekQuery,
  useGetAllStoresQuery,
} from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useAppSelector } from "@/redux/hooks";
import { isAdminRole } from "@/constants/roles";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import { SCHEDULE_VIEW_MODE } from "@/constants/schedule";
import type { ScheduleViewMode } from "@/constants/schedule";
import { getCurrentWeekInfo, getWeekDays, getWeekInfo, isShiftOver, toCalendarDay } from "@/shared/lib/date";
import type { WeekInfo } from "@/shared/lib/date";
import { useConfirm } from "@/shared/hooks/useConfirm";
import { useEditedRecord } from "@/shared/hooks/useEditedRecord";
import { useNotify } from "@/shared/hooks/useNotify";
import { buildMemberOptions } from "@/features/schedule/memberAutocompleteUtils";
import type { Member } from "@/types/member";
import type { ExtraWorkEntry, PlannedShift, ShiftTemplate, WeeklyScheduleEntry } from "@/types/schedule";
import type { Store } from "@/types/store";

export const SCHEDULE_TAB = {
  BY_STORE: "by_store",
  BY_MEMBER: "by_member",
  MY_SCHEDULE: "my_schedule",
} as const;
export type ScheduleTab = (typeof SCHEDULE_TAB)[keyof typeof SCHEDULE_TAB];

export interface ExtraWorkFilters {
  storeId: string;
  memberId: string;
  startDate: string;
  endDate: string;
}

/** One choice of `buildMemberOptions`, an untyped helper shared with other autocomplete filters. */
export interface MemberOption {
  value: string;
  label: string;
  member: Member;
}

const findScheduleForStore = (
  schedules: WeeklyScheduleEntry[],
  storeId: string,
  date: string,
  shiftTemplateId: string
): WeeklyScheduleEntry | undefined =>
  schedules.find((schedule) => {
    const sId = typeof schedule.store === "object" ? schedule.store?._id : schedule.store;
    if (sId !== storeId) return false;
    const scheduleDay = toCalendarDay(schedule.date);
    const scheduleTemplateId = typeof schedule.shiftTemplate === "string" ? schedule.shiftTemplate : schedule.shiftTemplate?._id;
    return scheduleDay === date && scheduleTemplateId === shiftTemplateId;
  });

interface QueryError {
  data?: unknown;
}

export interface WeeklyScheduleData {
  activeTab: ScheduleTab;
  setActiveTab: (tab: ScheduleTab) => void;
  tabs: { key: ScheduleTab; label: string; icon: unknown }[];
  currentWeek: WeekInfo;
  handleWeekChange: (year: number, week: number) => void;
  scheduleViewMode: ScheduleViewMode;
  setScheduleViewMode: (mode: ScheduleViewMode) => void;
  v2UiEnabled: boolean;
  canManage: boolean;
  isOrgAdmin: boolean;
  isInitialByStoreLoad: boolean;
  allStores: Store[];
  allMembersSchedules: WeeklyScheduleEntry[];
  activeShiftTemplates: ShiftTemplate[];
  members: Member[];
  activeStoreId?: string;
  weekDates: string[];
  showAssignmentModal: boolean;
  selectedSchedule: PlannedShift | null;
  selectedShiftTemplate: Pick<ShiftTemplate, "_id" | "name" | "startTime" | "endTime"> | null;
  selectedStore: Pick<Store, "_id" | "name"> | null;
  handleCombinedCellClick: (store: Pick<Store, "_id" | "name">, date: string, shiftTemplate: ShiftTemplate) => void;
  handleCloseModal: () => void;
  selectedCalendarDay: string | null;
  setSelectedCalendarDay: (day: string | null) => void;
  showExtraWorkModal: boolean;
  selectedDate: string | null;
  selectedMemberForExtraWork: string | null;
  handleOpenExtraWorkModal: (date?: string | null, memberId?: string | null) => void;
  handleCloseExtraWorkModal: () => void;
  extraWorkFilters: ExtraWorkFilters;
  handleFilterChange: (name: keyof ExtraWorkFilters, value: string) => void;
  clearFilters: () => void;
  extraWorkFilterMemberOptions: MemberOption[];
  extraWorkEntries: ExtraWorkEntry[];
  extraWorkLoading: boolean;
  totalHours: number;
  totalPayment: number;
  handleDeleteExtraWork: (entry: ExtraWorkEntry) => Promise<void>;
}

/** State and requests behind the weekly schedule page: the by-store, by-member and my-schedule tabs, and extra work. */
export const useWeeklyScheduleData = (v2UiEnabled: boolean): WeeklyScheduleData => {
  const notify = useNotify();
  const confirm = useConfirm();
  const activeStore = useAppSelector((state) => state.store.activeStore);
  const assignedStores = useAppSelector((state) => state.store.stores);
  const { isAdmin: isOrgAdmin, canManageStore: canManage } = useAuthRole();
  const canEditStore = useCallback(
    (store: Pick<Store, "_id">) => {
      if (isOrgAdmin) return true;
      if (!canManage || !store?._id) return false;
      return assignedStores.some((item) => String(item._id) === String(store._id));
    },
    [isOrgAdmin, canManage, assignedStores]
  );

  const [activeTab, setActiveTab] = useState<ScheduleTab>(SCHEDULE_TAB.BY_STORE);
  const [currentWeek, setCurrentWeek] = useState<WeekInfo>(getCurrentWeekInfo());
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [showExtraWorkModal, setShowExtraWorkModal] = useState(false);
  const [selectedShiftTemplate, setSelectedShiftTemplate] = useState<Pick<ShiftTemplate, "_id" | "name" | "startTime" | "endTime"> | null>(null);
  const [selectedStore, setSelectedStore] = useState<Pick<Store, "_id" | "name"> | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedMemberForExtraWork, setSelectedMemberForExtraWork] = useState<string | null>(null);
  const [extraWorkFilters, setExtraWorkFilters] = useState<ExtraWorkFilters>({ storeId: "", memberId: "", startDate: "", endDate: "" });
  const [scheduleViewMode, setScheduleViewMode] = useState<ScheduleViewMode>(SCHEDULE_VIEW_MODE.COMPACT);
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<string | null>(null);

  const extraWorkParams = useMemo(() => {
    const filters: Record<string, string> = {};
    if (extraWorkFilters.storeId) filters.storeId = extraWorkFilters.storeId;
    if (extraWorkFilters.memberId) filters.memberId = extraWorkFilters.memberId;
    if (extraWorkFilters.startDate) filters.startDate = extraWorkFilters.startDate;
    if (extraWorkFilters.endDate) filters.endDate = extraWorkFilters.endDate;
    return filters;
  }, [extraWorkFilters]);

  const { data: templatesResult, isLoading: templatesLoading, error: templatesError } = useGetActiveShiftTemplatesAllStoresQuery(undefined) as {
    data?: unknown;
    isLoading: boolean;
    error?: QueryError;
  };
  const activeShiftTemplates = useMemo(() => unwrapList(templatesResult) as ShiftTemplate[], [templatesResult]);

  const {
    data: weekResult,
    isLoading: allMembersLoading,
    error: weekError,
  } = useGetAllMembersWeekQuery(currentWeek, { skip: activeTab !== SCHEDULE_TAB.BY_STORE }) as {
    data?: unknown;
    isLoading: boolean;
    error?: QueryError;
  };
  const allMembersSchedules = useMemo(() => unwrapList(weekResult) as WeeklyScheduleEntry[], [weekResult]);
  const [selectedSchedule, setSelectedSchedule] = useEditedRecord(allMembersSchedules as unknown as (WeeklyScheduleEntry & { _id: string })[]);

  const { data: storesResult, isLoading: allStoresLoading, error: storesError } = useGetAllStoresQuery(undefined, { skip: activeTab !== SCHEDULE_TAB.BY_STORE }) as {
    data?: unknown;
    isLoading: boolean;
    error?: QueryError;
  };
  const allStores = useMemo(() => unwrapList(storesResult) as Store[], [storesResult]);

  const { data: membersResult } = useGetAllMembersQuery({ isActive: true }, { skip: !canManage }) as { data?: unknown };
  const members = useMemo(() => unwrapList(membersResult) as Member[], [membersResult]);

  const { data: extraWorkAllResult, isLoading: extraWorkAllLoading, error: extraWorkAllError } = useGetAllExtraWorkAllStoresQuery(extraWorkParams, {
    skip: !isOrgAdmin,
  }) as { data?: unknown; isLoading: boolean; error?: QueryError };
  const { data: extraWorkStoreResult, isLoading: extraWorkStoreLoading, error: extraWorkStoreError } = useGetAllExtraWorkQuery(extraWorkParams, {
    skip: !canManage || isOrgAdmin,
  }) as { data?: unknown; isLoading: boolean; error?: QueryError };
  const extraWorkResult = isOrgAdmin ? extraWorkAllResult : extraWorkStoreResult;
  const extraWorkLoading = isOrgAdmin ? extraWorkAllLoading : extraWorkStoreLoading;
  const extraWorkError = isOrgAdmin ? extraWorkAllError : extraWorkStoreError;
  const extraWorkEntries = useMemo(() => unwrapList(extraWorkResult) as ExtraWorkEntry[], [extraWorkResult]);
  const totalHours = extraWorkEntries.reduce((sum, entry) => sum + (entry.durationHours || 0), 0);
  const totalPayment = extraWorkEntries.reduce((sum, entry) => sum + (entry.paymentAmount || 0), 0);

  const [deleteExtraWork] = useDeleteExtraWorkMutation();

  const extraWorkFilterMembers = useMemo(
    () =>
      members.filter((m) => {
        if (m.isActive === false || isAdminRole(m.role)) return false;
        if (!extraWorkFilters.storeId) return true;
        return m.assignedStores?.some((s) => String(s._id) === String(extraWorkFilters.storeId) && s.isActive);
      }),
    [members, extraWorkFilters.storeId]
  );

  const extraWorkFilterMemberOptions = useMemo(() => buildMemberOptions(extraWorkFilterMembers) as MemberOption[], [extraWorkFilterMembers]);

  const isInitialByStoreLoad =
    (allMembersLoading && weekResult === undefined) || (templatesLoading && templatesResult === undefined) || (allStoresLoading && storesResult === undefined);

  const queryError = templatesError || weekError || storesError || extraWorkError;

  useEffect(() => {
    document.title = "POS | Weekly Schedule";
  }, []);

  useEffect(() => {
    setSelectedCalendarDay(null);
  }, [currentWeek.year, currentWeek.week]);

  useEffect(() => {
    if (queryError) {
      notify.error(queryError);
    }
  }, [notify, queryError]);

  const handleWeekChange = (year: number, week: number): void => {
    setCurrentWeek({ year, week });
  };

  const handleCombinedCellClick = useCallback(
    (store: Pick<Store, "_id" | "name">, date: string, shiftTemplate: ShiftTemplate) => {
      if (!canEditStore(store)) return;

      if (isShiftOver(date, shiftTemplate.endTime)) {
        notify.info("This shift has ended and can no longer be changed");
        return;
      }

      const existingSchedule = findScheduleForStore(allMembersSchedules, store._id, date, shiftTemplate._id);

      if (existingSchedule) {
        setSelectedSchedule(existingSchedule as WeeklyScheduleEntry & { _id: string });
      } else {
        const { year, week } = getWeekInfo(date);
        // No `_id`: this draft was not saved yet, same as `PlannedShift` without one.
        setSelectedSchedule({
          date,
          assignedMembers: [],
          year,
          weekNumber: week,
        } as unknown as WeeklyScheduleEntry & { _id: string });
      }

      setSelectedShiftTemplate(shiftTemplate);
      setSelectedStore(store);
      setShowAssignmentModal(true);
    },
    [canEditStore, allMembersSchedules, notify, setSelectedSchedule]
  );

  const handleCloseModal = (): void => {
    setShowAssignmentModal(false);
    setSelectedSchedule(null);
    setSelectedShiftTemplate(null);
    setSelectedStore(null);
  };

  const handleOpenExtraWorkModal = (date: string | null = null, memberId: string | null = null): void => {
    if (!canManage) return;
    setSelectedDate(date);
    setSelectedMemberForExtraWork(memberId);
    setShowExtraWorkModal(true);
  };

  const handleCloseExtraWorkModal = (): void => {
    setShowExtraWorkModal(false);
    setSelectedDate(null);
    setSelectedMemberForExtraWork(null);
  };

  const handleFilterChange = (name: keyof ExtraWorkFilters, value: string): void => {
    setExtraWorkFilters((prev) => ({
      ...prev,
      [name]: value,
      ...(name === "storeId" ? { memberId: "" } : {}),
    }));
  };

  const clearFilters = (): void => {
    setExtraWorkFilters({ storeId: "", memberId: "", startDate: "", endDate: "" });
  };

  const handleDeleteExtraWork = async (entry: ExtraWorkEntry): Promise<void> => {
    const confirmed = await confirm({
      title: "Delete extra work",
      message: "Are you sure you want to delete this extra work entry?",
      confirmText: "Delete",
      tone: "danger",
    });
    if (!confirmed) return;
    const storeId = typeof entry.store === "object" ? entry.store?._id : entry.store;
    try {
      await deleteExtraWork({ id: entry._id, storeId }).unwrap();
      notify.success("Extra work entry deleted");
    } catch (err) {
      notify.error(err, "Failed to delete extra work entry");
    }
  };

  const weekDates = useMemo(() => getWeekDays(currentWeek.year, currentWeek.week), [currentWeek.year, currentWeek.week]);

  const tabs = [
    { key: SCHEDULE_TAB.BY_STORE, label: "By Store", icon: undefined, show: true },
    { key: SCHEDULE_TAB.BY_MEMBER, label: "By Member", icon: undefined, show: canManage },
    { key: SCHEDULE_TAB.MY_SCHEDULE, label: "My Schedule", icon: undefined, show: !canManage },
  ].filter((t) => t.show);

  return {
    activeTab,
    setActiveTab,
    tabs,
    currentWeek,
    handleWeekChange,
    scheduleViewMode,
    setScheduleViewMode,
    v2UiEnabled,
    canManage,
    isOrgAdmin,
    isInitialByStoreLoad,
    allStores,
    allMembersSchedules,
    activeShiftTemplates,
    members,
    activeStoreId: activeStore?._id,
    weekDates,
    showAssignmentModal,
    selectedSchedule: selectedSchedule as PlannedShift | null,
    selectedShiftTemplate,
    selectedStore,
    handleCombinedCellClick,
    handleCloseModal,
    selectedCalendarDay,
    setSelectedCalendarDay,
    showExtraWorkModal,
    selectedDate,
    selectedMemberForExtraWork,
    handleOpenExtraWorkModal,
    handleCloseExtraWorkModal,
    extraWorkFilters,
    handleFilterChange,
    clearFilters,
    extraWorkFilterMemberOptions,
    extraWorkEntries,
    extraWorkLoading,
    totalHours,
    totalPayment,
    handleDeleteExtraWork,
  };
};
