import { useEffect, useMemo, useState } from "react";
import {
  useDeleteShiftCheckoutMutation,
  useGetDayShiftCheckoutsQuery,
  useGetMyShiftCheckoutsTodayQuery,
} from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { STORE_ROLE } from "@/constants/roles";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import { useConfirm } from "@/shared/hooks/useConfirm";
import { useNotify } from "@/shared/hooks/useNotify";
import { getVietnamToday } from "@/shared/lib/date";
import type { DayShiftCheckout, MyShiftRow } from "@/types/shiftCheckout";
import { getTotalBill } from "./checkoutTotals";

export type ShiftCheckoutTab = "my_shift" | "day";

export const SHIFT_CHECKOUT_TABS = { MY_SHIFT: "my_shift", DAY: "day" } as const satisfies Record<
  string,
  ShiftCheckoutTab
>;

interface QueryError {
  data?: string;
}

interface QueryResult {
  data?: unknown;
  isLoading: boolean;
  error?: QueryError;
  refetch: () => void;
}

const shiftStartMinutes = (startTime: string | undefined): number => {
  if (!startTime || typeof startTime !== "string") return 0;
  const [hours, minutes] = startTime.split(":").map(Number);
  return (hours || 0) * 60 + (minutes || 0);
};

const sortByShiftStartTimeAsc = <T extends { member?: { name?: string } }>(
  rows: T[],
  getTemplate: (row: T) => { startTime?: string } | undefined
): T[] =>
  [...rows].sort((a, b) => {
    const ta = shiftStartMinutes(getTemplate(a)?.startTime);
    const tb = shiftStartMinutes(getTemplate(b)?.startTime);
    if (ta !== tb) return ta - tb;
    const nameA = a.member?.name ?? "";
    const nameB = b.member?.name ?? "";
    return nameA.localeCompare(nameB);
  });

export interface DaySummary {
  totalBill: number;
  balanced: number;
  mismatch: number;
  count: number;
}

export interface ShiftCheckoutData {
  activeTab: ShiftCheckoutTab;
  setActiveTab: (tab: ShiftCheckoutTab) => void;
  /** The tabs to show: the day overview only when the role may see it. */
  showDayTab: boolean;
  activeDate: string;
  setActiveDate: (date: string) => void;
  /** The my-shift tab's date, which refreshes after a check-in regardless of the active tab. */
  selectedDate: string;
  canViewDay: boolean;
  canEditCheckout: boolean;
  canManage: boolean;
  isListLoading: boolean;
  sortedMyShifts: MyShiftRow[];
  sortedDayCheckouts: DayShiftCheckout[];
  daySummary: DaySummary;
  refetchMyShifts: () => void;
  refetchDay: () => void;
  deleteLoading: boolean;
  handleDeleteCheckout: (checkout: DayShiftCheckout) => Promise<void>;
}

/** The queries, mutation and derived data of the shift checkout page, for the two tabs and their dates. */
export const useShiftCheckoutData = (): ShiftCheckoutData => {
  const notify = useNotify();
  const confirm = useConfirm();
  const { storeRole, canManageStore: canManage } = useAuthRole();
  const canViewDay = canManage || storeRole === STORE_ROLE.OWNER || storeRole === STORE_ROLE.MANAGER;
  const canEditCheckout = canViewDay;

  const [activeTab, setActiveTab] = useState<ShiftCheckoutTab>(SHIFT_CHECKOUT_TABS.MY_SHIFT);
  const [selectedDate, setSelectedDate] = useState(getVietnamToday());
  const [dayDate, setDayDate] = useState(getVietnamToday());

  const {
    data: myShiftsResult,
    isLoading,
    error: myError,
    refetch: refetchMyShifts,
  } = useGetMyShiftCheckoutsTodayQuery(
    { date: selectedDate },
    { skip: activeTab !== SHIFT_CHECKOUT_TABS.MY_SHIFT }
  ) as QueryResult;
  const myShifts = unwrapList(myShiftsResult) as MyShiftRow[];

  const {
    data: dayResult,
    isLoading: dayLoading,
    error: dayError,
    refetch: refetchDay,
  } = useGetDayShiftCheckoutsQuery(dayDate, {
    skip: activeTab !== SHIFT_CHECKOUT_TABS.DAY || !canViewDay,
  }) as QueryResult;
  const dayCheckouts = unwrapList(dayResult) as DayShiftCheckout[];

  const [deleteCheckout, { isLoading: deleteLoading }] = useDeleteShiftCheckoutMutation();

  const error = myError ?? dayError;
  useEffect(() => {
    if (error) notify.error(error);
  }, [error, notify]);

  const sortedMyShifts = useMemo(
    () => sortByShiftStartTimeAsc(myShifts, (row) => row.schedule?.shiftTemplate),
    [myShifts]
  );

  const sortedDayCheckouts = useMemo(
    () => sortByShiftStartTimeAsc(dayCheckouts, (checkout) => checkout.shiftTemplate),
    [dayCheckouts]
  );

  const daySummary = useMemo<DaySummary>(() => {
    let totalBill = 0;
    let balanced = 0;
    let mismatch = 0;
    for (const checkout of sortedDayCheckouts) {
      totalBill += getTotalBill(checkout);
      if (checkout.status === "balanced") balanced += 1;
      else if (checkout.status === "mismatch") mismatch += 1;
    }
    return { totalBill, balanced, mismatch, count: sortedDayCheckouts.length };
  }, [sortedDayCheckouts]);

  const handleDeleteCheckout = async (checkout: DayShiftCheckout): Promise<void> => {
    const memberName = checkout.member?.name ?? "this member";
    const confirmed = await confirm({
      title: "Delete checkout",
      message: `Delete checkout for ${memberName}? They can submit again after deletion.`,
      confirmText: "Delete",
      tone: "danger",
    });
    if (!confirmed) return;
    try {
      await deleteCheckout(checkout._id).unwrap();
      notify.success("Shift checkout deleted");
      refetchDay();
    } catch (err) {
      notify.error(err, "Failed to delete checkout");
    }
  };

  const activeDate = activeTab === SHIFT_CHECKOUT_TABS.DAY ? dayDate : selectedDate;
  const setActiveDate = activeTab === SHIFT_CHECKOUT_TABS.DAY ? setDayDate : setSelectedDate;
  const isListLoading = activeTab === SHIFT_CHECKOUT_TABS.DAY ? dayLoading : isLoading;

  return {
    activeTab,
    setActiveTab,
    showDayTab: canViewDay,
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
  };
};
