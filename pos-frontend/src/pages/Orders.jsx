import { useState, useEffect, useRef, useMemo } from "react";
import { MdFilterList, MdPerson, MdPayment, MdStore, MdChevronLeft, MdChevronRight } from "react-icons/md";
import OrderCard from "../components/orders/OrderCard";
import FeaturePageHeader from "../components/shared/FeaturePageHeader";
import DateFilter from "../components/shared/DateFilter";
import FilterToggleButton from "../components/shared/FilterToggleButton";
import EmptyState from "../components/shared/EmptyState";
import FullScreenLoader from "../components/shared/FullScreenLoader";
import { useGetOrdersQuery, useGetAllMembersQuery } from "../redux/api/endpoints";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import { unwrapList, unwrapPaginated } from "../redux/api/queryResult";
import {
  ORDER_STATUS,
  ORDER_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  VENDOR,
  VENDOR_LABEL,
} from "@/constants/order";
import { toOptions } from "@/shared/lib/options";
import { formatCalendarDay, getVietnamToday } from "@/shared/lib/date";
import { useNotify } from "@/shared/hooks/useNotify";

const Orders = () => {
  const notify = useNotify();
  const { canManageStore: isAdmin } = useAuthRole();

  // Scroll container ref for scroll position persistence
  const scrollContainerRef = useRef(null);
  const hasRestoredScroll = useRef(false);

  const [status, setStatus] = useState("all");
  const [startDate, setStartDate] = useState(getVietnamToday());
  const [endDate, setEndDate] = useState(getVietnamToday());
  const [showDateFilter, setShowDateFilter] = useState(false);
  const [createdBy, setCreatedBy] = useState("all");
  const [showCreatedByFilter, setShowCreatedByFilter] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("all");
  const [showPaymentFilter, setShowPaymentFilter] = useState(false);
  const [thirdPartyVendor, setThirdPartyVendor] = useState("all");
  const [showVendorFilter, setShowVendorFilter] = useState(false);
  const [page, setPage] = useState(1);
  const LIMIT = 50;

  const params = useMemo(() => {
    if (status === "web") {
      return { status: ORDER_STATUS.PENDING, source: "web", paginate: true, page, limit: LIMIT };
    }
    const next = { status, paginate: true, page, limit: LIMIT };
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

  const { data: ordersResult, isLoading, isFetching, error } = useGetOrdersQuery(params);
  const { items: orders, pagination } = unwrapPaginated(ordersResult);
  const { data: membersResult } = useGetAllMembersQuery(
    { isActive: true },
    { skip: !isAdmin }
  );
  const members = unwrapList(membersResult);
  const activeMembers = members.filter((member) => member.isActive !== false);

  useEffect(() => {
    document.title = "POS | Orders";
    hasRestoredScroll.current = false;
  }, [isAdmin]);

  // Separate effect for scroll position restoration after data loads
  useEffect(() => {
    if (!isLoading && orders.length > 0 && scrollContainerRef.current && !hasRestoredScroll.current) {
      const savedScrollPosition = sessionStorage.getItem('orders-scroll-position');
      if (savedScrollPosition) {
        // Use requestAnimationFrame to ensure DOM is fully rendered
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


  // Save scroll position when component unmounts
  useEffect(() => {
    const scrollContainer = scrollContainerRef.current;
    return () => {
      if (scrollContainer) {
        sessionStorage.setItem('orders-scroll-position', scrollContainer.scrollTop.toString());
      }
    };
  }, []);

  // Reset to page 1 whenever filters change
  useEffect(() => {
    setPage(1);
  }, [status, startDate, endDate, createdBy, paymentMethod, thirdPartyVendor]);

  // Show error message if there's an error
  useEffect(() => {
    if (error) {
      notify.error(error);
    }
  }, [error, notify]);

  // Add scroll event listener to save scroll position continuously
  useEffect(() => {
    const scrollContainer = scrollContainerRef.current;
    if (!scrollContainer) return;

    const handleScroll = () => {
      sessionStorage.setItem('orders-scroll-position', scrollContainer.scrollTop.toString());
    };

    // Throttle scroll events to improve performance
    let timeoutId;
    const throttledHandleScroll = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(handleScroll, 100);
    };

    scrollContainer.addEventListener('scroll', throttledHandleScroll);
    
    return () => {
      scrollContainer.removeEventListener('scroll', throttledHandleScroll);
      clearTimeout(timeoutId);
    };
  }, []);

  // Listen for page visibility changes (when user navigates back)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && !hasRestoredScroll.current) {
        // Page became visible again, try to restore scroll position
        setTimeout(() => {
          if (!isLoading && scrollContainerRef.current) {
            const savedScrollPosition = sessionStorage.getItem('orders-scroll-position');
            if (savedScrollPosition) {
              scrollContainerRef.current.scrollTop = parseInt(savedScrollPosition, 10);
              hasRestoredScroll.current = true;
            }
          }
        }, 200);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isLoading]);

  const handleDateChange = ({
    startDate: newStartDate,
    endDate: newEndDate,
  }) => {
    setStartDate(newStartDate);
    setEndDate(newEndDate);
  };

  // Filter orders by status on frontend (createdBy filtering is now done on backend)
  const filteredOrders = orders.filter((order) => {
    if (status === "web") return order.source === "web";
    return status === "all" || order.orderStatus === status;
  });

  // Calculate status counts (backend already filtered by createdBy)
  const statusButtons = [
    { key: "all", label: "All", shortLabel: "ALL", count: orders?.length || 0 },
    {
      key: "web",
      label: "Web",
      shortLabel: "WEB",
      count:
        status === "web"
          ? pagination?.total || orders.length
          : orders?.filter((order) => order.source === "web" && order.orderStatus === ORDER_STATUS.PENDING).length || 0,
    },
    {
      key: ORDER_STATUS.PROGRESS,
      label: ORDER_STATUS_LABEL[ORDER_STATUS.PROGRESS],
      shortLabel: "INP",
      count: orders?.filter((o) => o.orderStatus === ORDER_STATUS.PROGRESS).length || 0,
    },
    {
      key: ORDER_STATUS.COMPLETED,
      label: ORDER_STATUS_LABEL[ORDER_STATUS.COMPLETED],
      shortLabel: "COM",
      count: orders?.filter((o) => o.orderStatus === ORDER_STATUS.COMPLETED).length || 0,
    },
    {
      key: ORDER_STATUS.CANCELLED,
      label: ORDER_STATUS_LABEL[ORDER_STATUS.CANCELLED],
      shortLabel: "CAN",
      count: orders?.filter((o) => o.orderStatus === ORDER_STATUS.CANCELLED).length || 0,
    },
  ];

  if (isLoading && !orders.length) {
    return <FullScreenLoader />;
  }

  return (
    <section className="min-h-screen bg-surface-raised pb-20">
      <FeaturePageHeader
        title="Orders"
        subtitle={
          <span>
            {pagination?.total ?? orders.length} orders found
            {isAdmin && createdBy !== "all" ? (
              <span className="ml-1 hidden sm:inline">
                by {members.find((m) => m._id === createdBy)?.name || "Unknown"}
              </span>
            ) : null}
            {isAdmin && paymentMethod !== "all" ? (
              <span className="ml-1 hidden sm:inline">• {paymentMethod} payments</span>
            ) : null}
            {isAdmin && thirdPartyVendor !== "all" ? (
              <span className="ml-1 hidden sm:inline">
                • {thirdPartyVendor === VENDOR.NONE ? "Direct orders" : thirdPartyVendor}
              </span>
            ) : null}
            {isAdmin && startDate === endDate ? (
              <span className="ml-1 hidden sm:inline">
                for {formatCalendarDay(startDate, "numeric")}
              </span>
            ) : null}
            {isAdmin && startDate !== endDate ? (
              <span className="ml-1 hidden sm:inline">
                from {formatCalendarDay(startDate, "numeric")} to{" "}
                {formatCalendarDay(endDate, "numeric")}
              </span>
            ) : null}
          </span>
        }
        actions={
          isAdmin ? (
            <>
              <FilterToggleButton
                active={showDateFilter}
                onClick={() => setShowDateFilter(!showDateFilter)}
                icon={<MdFilterList size={16} />}
                label="Date"
              />
              <FilterToggleButton
                active={showCreatedByFilter}
                onClick={() => setShowCreatedByFilter(!showCreatedByFilter)}
                icon={<MdPerson size={16} />}
                label="Staff"
              />
              <FilterToggleButton
                active={showPaymentFilter}
                onClick={() => setShowPaymentFilter(!showPaymentFilter)}
                icon={<MdPayment size={16} />}
                label="Payment"
              />
              <FilterToggleButton
                active={showVendorFilter}
                onClick={() => setShowVendorFilter(!showVendorFilter)}
                icon={<MdStore size={16} />}
                label="Vendor"
              />
            </>
          ) : null
        }
      />

      {/* Date Filter Section - Admin Only */}
      {isAdmin && showDateFilter && (
        <div className="px-4 sm:px-10 py-4 border-b border-line bg-surface">
          <DateFilter
            onDateChange={handleDateChange}
            initialStartDate={startDate}
            initialEndDate={endDate}
          />
        </div>
      )}

      {/* Created By Filter Section - Admin Only */}
      {isAdmin && showCreatedByFilter && (
        <div className="px-4 sm:px-10 py-4 border-b border-line bg-surface">
          <div className="bg-surface-raised rounded-lg p-4 border border-line">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-content text-sm font-semibold flex items-center gap-2">
                <MdPerson size={16} />
                Filter by Created By
              </h3>
            </div>
            
            <div className="space-y-3">
              <div>
                <label className="block text-content-muted text-xs font-medium mb-2">
                  Select Staff Member
                </label>
                <select
                  value={createdBy}
                  onChange={(e) => setCreatedBy(e.target.value)}
                  className="w-full px-3 py-2 bg-surface-input border border-line rounded-lg text-content text-sm focus:outline-none focus:border-brand transition-colors"
                >
                  <option value="all">All Staff Members</option>
                  {activeMembers.map((member) => (
                    <option key={member._id} value={member._id}>
                      {member.name} ({member.role})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Current selection display */}
            <div className="mt-3 pt-3 border-t border-line">
              <div className="flex items-center justify-between text-xs">
                <span className="text-content-muted">Selected:</span>
                <span className="text-content font-medium">
                  {createdBy === "all" 
                    ? "All Staff Members"
                    : members.find(m => m._id === createdBy)?.name || "Unknown"
                  }
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payment Method Filter Section - Admin Only */}
      {isAdmin && showPaymentFilter && (
        <div className="px-4 sm:px-10 py-4 border-b border-line bg-surface">
          <div className="bg-surface-raised rounded-lg p-4 border border-line">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-content text-sm font-semibold flex items-center gap-2">
                <MdPayment size={16} />
                Filter by Payment Method
              </h3>
            </div>
            
            <div className="space-y-3">
              <div>
                <label className="block text-content-muted text-xs font-medium mb-2">
                  Select Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 bg-surface-input border border-line rounded-lg text-content text-sm focus:outline-none focus:border-brand transition-colors"
                >
                  <option value="all">All Payment Methods</option>
                  {toOptions(PAYMENT_METHOD_LABEL).map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Current selection display */}
            <div className="mt-3 pt-3 border-t border-line">
              <div className="flex items-center justify-between text-xs">
                <span className="text-content-muted">Selected:</span>
                <span className="text-content font-medium">
                  {paymentMethod === "all" ? "All Payment Methods" : paymentMethod}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Third Party Vendor Filter Section - Admin Only */}
      {isAdmin && showVendorFilter && (
        <div className="px-4 sm:px-10 py-4 border-b border-line bg-surface">
          <div className="bg-surface-raised rounded-lg p-4 border border-line">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-content text-sm font-semibold flex items-center gap-2">
                <MdStore size={16} />
                Filter by Third Party Vendor
              </h3>
            </div>
            
            <div className="space-y-3">
              <div>
                <label className="block text-content-muted text-xs font-medium mb-2">
                  Select Vendor
                </label>
                <select
                  value={thirdPartyVendor}
                  onChange={(e) => setThirdPartyVendor(e.target.value)}
                  className="w-full px-3 py-2 bg-surface-input border border-line rounded-lg text-content text-sm focus:outline-none focus:border-brand transition-colors"
                >
                  <option value="all">All Vendors</option>
                  <option value={VENDOR.NONE}>Direct Orders (No Vendor)</option>
                  <option value={VENDOR.SHOPEE}>Shopee</option>
                  <option value={VENDOR.GRAB}>Grab</option>
                </select>
              </div>
            </div>

            {/* Current selection display */}
            <div className="mt-3 pt-3 border-t border-line">
              <div className="flex items-center justify-between text-xs">
                <span className="text-content-muted">Selected:</span>
                <span className="text-content font-medium">
                  {thirdPartyVendor === "all" 
                    ? "All Vendors" 
                    : VENDOR_LABEL[thirdPartyVendor]
                  }
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Status Filter Section */}
      <div className="px-4 sm:px-10 py-4 border-b border-line">
     
        <div className="flex items-center gap-2">
          {statusButtons.map(({ key, label, shortLabel, count }) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setStatus(key);
                setPage(1);
              }}
              className={`flex min-h-[40px] min-w-0 flex-1 items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold transition-all duration-200 sm:flex-none sm:justify-start sm:gap-1.5 sm:px-4 sm:text-sm sm:font-medium ${
                status === key
                  ? key === ORDER_STATUS.CANCELLED
                    ? "bg-red-600 text-white"
                    : "bg-brand text-content"
                  : key === ORDER_STATUS.CANCELLED
                  ? "bg-surface-input text-red-400 hover:bg-red-900/30 hover:text-red-300 border border-red-800/50"
                  : "bg-surface-input text-content-muted hover:bg-line hover:text-content border border-line"
              }`}
            >
              <span className="sm:hidden">{shortLabel}</span>
              <span className="hidden sm:inline">{label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs ${
                  status === key
                    ? key === ORDER_STATUS.CANCELLED
                      ? "bg-white/20 text-white"
                      : "bg-surface-raised/20 text-content"
                    : key === ORDER_STATUS.CANCELLED
                    ? "bg-red-800/50 text-red-300"
                    : "bg-line text-content-muted"
                }`}
              >
                {count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Orders Grid */}
      <div 
        ref={scrollContainerRef}
        className="px-4 sm:px-10 py-4 overflow-y-scroll scrollbar-hide h-[calc(100vh-370px)] sm:h-[calc(100%-330px)]"
      >
        {filteredOrders.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredOrders.map((order) => (
              <OrderCard key={order._id} order={order} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={MdFilterList}
            variant="rich"
            title="No Orders Found"
            message={
              status === "all"
                ? isAdmin
                  ? "No orders found for the selected date range. Try selecting a different date or check if there are any orders in the system."
                  : "No orders found in the system. Orders will appear here once customers start placing them."
                : isAdmin
                  ? `No orders with status "${status}" found for the selected date range. Try changing the status filter or date range.`
                  : `No orders with status "${status}" found. Try changing the status filter.`
            }
            action={{
              label: "Reset Filters",
              onClick: () => {
                setStatus("all");
                if (isAdmin) {
                  setStartDate(getVietnamToday());
                  setEndDate(getVietnamToday());
                  setCreatedBy("all");
                  setPaymentMethod("all");
                  setThirdPartyVendor("all");
                }
              },
            }}
          />
        )}
      </div>

      {/* Pagination Controls */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between px-4 sm:px-10 py-3 border-t border-line bg-surface">
          <span className="text-xs text-content-muted">
            Page {pagination.page} of {pagination.totalPages} &nbsp;·&nbsp; {pagination.total} total
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={!pagination.hasPrev || isFetching}
              className="p-1.5 rounded-lg bg-surface-input border border-line text-content-muted hover:text-content hover:bg-line disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <MdChevronLeft size={18} />
            </button>

            {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === pagination.totalPages || Math.abs(p - pagination.page) <= 1)
              .reduce((acc, p, idx, arr) => {
                if (idx > 0 && p - arr[idx - 1] > 1) acc.push('…');
                acc.push(p);
                return acc;
              }, [])
              .map((item, idx) =>
                item === '…' ? (
                  <span key={`ellipsis-${idx}`} className="text-content-muted text-sm px-1">…</span>
                ) : (
                  <button
                    key={item}
                    onClick={() => setPage(item)}
                    disabled={isFetching}
                    className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${
                      item === pagination.page
                        ? 'bg-brand text-content'
                        : 'bg-surface-input text-content-muted hover:bg-line hover:text-content border border-line'
                    }`}
                  >
                    {item}
                  </button>
                )
              )}

            <button
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              disabled={!pagination.hasNext || isFetching}
              className="p-1.5 rounded-lg bg-surface-input border border-line text-content-muted hover:text-content hover:bg-line disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <MdChevronRight size={18} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

export default Orders;
