import { useEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import { useGetAllMembersQuery, useGetOrdersQuery } from "@/redux/api/endpoints";
import { unwrapList, unwrapPaginated } from "@/redux/api/queryResult";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import { useNotify } from "@/shared/hooks/useNotify";
import { getVietnamToday } from "@/shared/lib/date";
import { ORDER_STATUS, ORDER_STATUS_LABEL } from "@/constants/order";
import type { Member } from "@/types/member";
import type { Order } from "@/types/order";

const LIMIT = 50;
const SCROLL_STORAGE_KEY = "orders-scroll-position";

/** The status tabs use `"web"` and `"all"` alongside the real `OrderStatus` values. */
type StatusFilter = "all" | "web" | Order["orderStatus"];

export interface OrdersPagination {
  page: number;
  totalPages: number;
  total: number;
  hasPrev: boolean;
  hasNext: boolean;
}

export interface StatusButton {
  key: StatusFilter;
  label: string;
  shortLabel: string;
  count: number;
}

interface QueryResult<Data> {
  data?: Data;
  isLoading: boolean;
  isFetching: boolean;
  error?: unknown;
}

export interface DateRange {
  startDate: string;
  endDate: string;
}

export interface UseOrdersListData {
  isAdmin: boolean;
  status: StatusFilter;
  setStatus: (status: StatusFilter) => void;
  startDate: string;
  endDate: string;
  onDateChange: (range: DateRange) => void;
  createdBy: string;
  setCreatedBy: (memberId: string) => void;
  paymentMethod: string;
  setPaymentMethod: (method: string) => void;
  thirdPartyVendor: string;
  setThirdPartyVendor: (vendor: string) => void;
  page: number;
  setPage: (updater: number | ((page: number) => number)) => void;
  showDateFilter: boolean;
  toggleDateFilter: () => void;
  showCreatedByFilter: boolean;
  toggleCreatedByFilter: () => void;
  showPaymentFilter: boolean;
  togglePaymentFilter: () => void;
  showVendorFilter: boolean;
  toggleVendorFilter: () => void;
  members: Member[];
  activeMembers: Member[];
  orders: Order[];
  filteredOrders: Order[];
  statusButtons: StatusButton[];
  pagination: OrdersPagination | null;
  isLoading: boolean;
  isFetching: boolean;
  resetFilters: () => void;
  scrollContainerRef: RefObject<HTMLDivElement>;
}

/** Orders list page: filters, pagination and the scroll-position persistence that goes with them. */
export const useOrdersListData = (): UseOrdersListData => {
  const notify = useNotify();
  const { canManageStore: isAdmin } = useAuthRole();

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const hasRestoredScroll = useRef(false);

  const [status, setStatus] = useState<StatusFilter>("all");
  const [startDate, setStartDate] = useState(getVietnamToday());
  const [endDate, setEndDate] = useState(getVietnamToday());
  const [createdBy, setCreatedBy] = useState("all");
  const [paymentMethod, setPaymentMethod] = useState("all");
  const [thirdPartyVendor, setThirdPartyVendor] = useState("all");
  const [page, setPage] = useState(1);
  const [showDateFilter, setShowDateFilter] = useState(false);
  const [showCreatedByFilter, setShowCreatedByFilter] = useState(false);
  const [showPaymentFilter, setShowPaymentFilter] = useState(false);
  const [showVendorFilter, setShowVendorFilter] = useState(false);

  const params = useMemo(() => {
    if (status === "web") {
      return { status: ORDER_STATUS.PENDING, source: "web", paginate: true, page, limit: LIMIT };
    }
    const next: Record<string, unknown> = { status, paginate: true, page, limit: LIMIT };
    if (isAdmin) {
      next.startDate = startDate;
      next.endDate = endDate;
      next.createdBy = createdBy;
      next.paymentMethod = paymentMethod;
      next.thirdPartyVendor = thirdPartyVendor;
    } else {
      const today = getVietnamToday();
      next.startDate = today;
      next.endDate = today;
    }
    return next;
  }, [status, startDate, endDate, createdBy, paymentMethod, thirdPartyVendor, isAdmin, page]);

  const { data: ordersResult, isLoading, isFetching, error } = useGetOrdersQuery(params) as QueryResult<unknown>;
  const { items: orders, pagination: rawPagination } = unwrapPaginated(ordersResult) as {
    items: Order[];
    pagination: Partial<OrdersPagination> | null;
  };
  const pagination: OrdersPagination | null = rawPagination
    ? {
        page: rawPagination.page ?? 1,
        totalPages: rawPagination.totalPages ?? 1,
        total: rawPagination.total ?? orders.length,
        hasPrev: rawPagination.hasPrev ?? false,
        hasNext: rawPagination.hasNext ?? false,
      }
    : null;

  const { data: membersResult } = useGetAllMembersQuery(
    { isActive: true },
    { skip: !isAdmin }
  ) as QueryResult<unknown>;
  const members = unwrapList(membersResult) as Member[];
  const activeMembers = members.filter((member) => member.isActive !== false);

  useEffect(() => {
    document.title = "POS | Orders";
    hasRestoredScroll.current = false;
  }, [isAdmin]);

  // Restore the scroll position once the data for the new filters has loaded.
  useEffect(() => {
    if (!isLoading && orders.length > 0 && scrollContainerRef.current && !hasRestoredScroll.current) {
      const savedScrollPosition = sessionStorage.getItem(SCROLL_STORAGE_KEY);
      if (savedScrollPosition) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (scrollContainerRef.current) {
              scrollContainerRef.current.scrollTop = parseInt(savedScrollPosition, 10);
              hasRestoredScroll.current = true;
            }
          });
        });
      }
    }
  }, [isLoading, orders.length]);

  // Save the scroll position when the page unmounts.
  useEffect(() => {
    const scrollContainer = scrollContainerRef.current;
    return () => {
      if (scrollContainer) {
        sessionStorage.setItem(SCROLL_STORAGE_KEY, scrollContainer.scrollTop.toString());
      }
    };
  }, []);

  // Reset to page 1 whenever a filter changes.
  useEffect(() => {
    setPage(1);
  }, [status, startDate, endDate, createdBy, paymentMethod, thirdPartyVendor]);

  useEffect(() => {
    if (error) {
      notify.error(error);
    }
  }, [error, notify]);

  // Save the scroll position continuously, not only on unmount.
  useEffect(() => {
    const scrollContainer = scrollContainerRef.current;
    if (!scrollContainer) return;

    let timeoutId: ReturnType<typeof setTimeout>;
    const throttledHandleScroll = (): void => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        sessionStorage.setItem(SCROLL_STORAGE_KEY, scrollContainer.scrollTop.toString());
      }, 100);
    };

    scrollContainer.addEventListener("scroll", throttledHandleScroll);
    return () => {
      scrollContainer.removeEventListener("scroll", throttledHandleScroll);
      clearTimeout(timeoutId);
    };
  }, []);

  // Restore the scroll position again once the tab becomes visible, e.g. after navigating back.
  useEffect(() => {
    const handleVisibilityChange = (): void => {
      if (!document.hidden && !hasRestoredScroll.current) {
        setTimeout(() => {
          if (!isLoading && scrollContainerRef.current) {
            const savedScrollPosition = sessionStorage.getItem(SCROLL_STORAGE_KEY);
            if (savedScrollPosition) {
              scrollContainerRef.current.scrollTop = parseInt(savedScrollPosition, 10);
              hasRestoredScroll.current = true;
            }
          }
        }, 200);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [isLoading]);

  const onDateChange = ({ startDate: newStartDate, endDate: newEndDate }: DateRange): void => {
    setStartDate(newStartDate);
    setEndDate(newEndDate);
  };

  // The backend already filters by createdBy; the status is also applied on the frontend.
  const filteredOrders = orders.filter((order) => {
    if (status === "web") return order.source === "web";
    return status === "all" || order.orderStatus === status;
  });

  const statusButtons: StatusButton[] = [
    { key: "all", label: "All", shortLabel: "ALL", count: orders.length },
    {
      key: "web",
      label: "Web",
      shortLabel: "WEB",
      count:
        status === "web"
          ? pagination?.total ?? orders.length
          : orders.filter((order) => order.source === "web" && order.orderStatus === ORDER_STATUS.PENDING).length,
    },
    {
      key: ORDER_STATUS.PROGRESS,
      label: ORDER_STATUS_LABEL[ORDER_STATUS.PROGRESS],
      shortLabel: "INP",
      count: orders.filter((order) => order.orderStatus === ORDER_STATUS.PROGRESS).length,
    },
    {
      key: ORDER_STATUS.COMPLETED,
      label: ORDER_STATUS_LABEL[ORDER_STATUS.COMPLETED],
      shortLabel: "COM",
      count: orders.filter((order) => order.orderStatus === ORDER_STATUS.COMPLETED).length,
    },
    {
      key: ORDER_STATUS.CANCELLED,
      label: ORDER_STATUS_LABEL[ORDER_STATUS.CANCELLED],
      shortLabel: "CAN",
      count: orders.filter((order) => order.orderStatus === ORDER_STATUS.CANCELLED).length,
    },
  ];

  const resetFilters = (): void => {
    setStatus("all");
    if (isAdmin) {
      setStartDate(getVietnamToday());
      setEndDate(getVietnamToday());
      setCreatedBy("all");
      setPaymentMethod("all");
      setThirdPartyVendor("all");
    }
  };

  return {
    isAdmin,
    status,
    setStatus,
    startDate,
    endDate,
    onDateChange,
    createdBy,
    setCreatedBy,
    paymentMethod,
    setPaymentMethod,
    thirdPartyVendor,
    setThirdPartyVendor,
    page,
    setPage,
    showDateFilter,
    toggleDateFilter: () => setShowDateFilter((shown) => !shown),
    showCreatedByFilter,
    toggleCreatedByFilter: () => setShowCreatedByFilter((shown) => !shown),
    showPaymentFilter,
    togglePaymentFilter: () => setShowPaymentFilter((shown) => !shown),
    showVendorFilter,
    toggleVendorFilter: () => setShowVendorFilter((shown) => !shown),
    members,
    activeMembers,
    orders,
    filteredOrders,
    statusButtons,
    pagination,
    isLoading,
    isFetching,
    resetFilters,
    scrollContainerRef,
  };
};
