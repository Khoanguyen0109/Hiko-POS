import { useState, useEffect, useMemo, useCallback } from "react";
import PropTypes from "prop-types";
import { MdCategory, MdDateRange, MdToday, MdCalendarMonth, MdLocalOffer, MdAccountBalanceWallet, MdAnalytics, MdPayment, MdReceipt, MdStorage, MdBusiness } from "react-icons/md";
import { BiSolidDish } from "react-icons/bi";
import { MdAddCircle } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "../constants";
import { canManageStore, isAdminRole } from "@/constants/roles";
import Metrics from "../components/dashboard/Metrics";
import PromotionMetrics from "../components/dashboard/PromotionMetrics";
import SalaryMetrics from "../components/dashboard/SalaryMetrics";
import StorageAnalytics from "../components/dashboard/StorageAnalytics";
import MaterialVariance from "../components/dashboard/MaterialVariance";
import RewardsDashboard from "../components/dashboard/RewardsDashboard";
import RedeemRewardDashboard from "../components/dashboard/RedeemRewardDashboard";
import ShiftCheckoutDashboard from "../components/dashboard/ShiftCheckoutDashboard";
import CategoryModal from "../components/dashboard/CategoryModal";
import DishModal from "../components/dashboard/DishModal";
import { getStoredUser } from "../utils/auth";
import { formatVND } from "../utils";
import { getTodayDateVietnam, getDateRangeByPeriodVietnam } from "../utils/dateUtils";
import { useGetSpendingAnalyticsQuery } from "../redux/api/endpoints";
import DateFilterBar from "../components/shared/DateFilterBar";
import LoadingState from "../components/shared/LoadingState";
import EmptyState from "../components/shared/EmptyState";
import StoreSummariesTable from "../components/dashboard/StoreSummariesTable";
import { SPENDING_PAYMENT_STATUS } from "@/constants/spending";

// Spending Analytics Component
const SpendingAnalytics = ({ dashboardData, loading, error, periodLabel = "This Month" }) => {
  if (loading) {
    return <LoadingState message="Loading analytics..." />;
  }

  if (error) {
    return (
      <EmptyState
        icon={MdAnalytics}
        variant="rich"
        title="Error loading analytics"
        message={error}
      />
    );
  }

  if (!dashboardData) {
    return (
      <EmptyState
        icon={MdAnalytics}
        variant="rich"
        title="No analytics data available"
        message="Try creating some spending records first"
      />
    );
  }

  const { summary, spendingByCategory, spendingByVendor, monthlyTrend, paymentStatusBreakdown, storeSummaries, scope } = dashboardData;
  const latestMonth = monthlyTrend?.length ? monthlyTrend[monthlyTrend.length - 1] : null;

  return (
    <div className="container mx-auto px-4 md:px-6">
      <div className="space-y-4 sm:space-y-6 lg:space-y-8">
        {scope === "all" && (
          <p className="text-sm text-[#ababab]">All stores · aggregated spending analytics</p>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
          <div className="bg-[#262626] rounded-lg p-4 sm:p-5 lg:p-6 border border-[#343434]">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <MdAccountBalanceWallet className="text-xl sm:text-2xl text-brand" />
              <span className="text-[#ababab] text-xs sm:text-sm">{periodLabel}</span>
            </div>
            <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-[#f5f5f5] mb-1">
              {formatVND(summary?.totalAmount || 0)}
            </h3>
            <p className="text-[#ababab] text-xs sm:text-sm">Total Spending</p>
          </div>

          <div className="bg-[#262626] rounded-lg p-4 sm:p-5 lg:p-6 border border-[#343434]">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <MdReceipt className="text-xl sm:text-2xl text-[#10B981]" />
              <span className="text-[#ababab] text-xs sm:text-sm">{periodLabel}</span>
            </div>
            <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-[#f5f5f5] mb-1">
              {summary?.count || 0}
            </h3>
            <p className="text-[#ababab] text-xs sm:text-sm">Total Records</p>
          </div>

          <div className="bg-[#262626] rounded-lg p-4 sm:p-5 lg:p-6 border border-[#343434]">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <MdPayment className="text-xl sm:text-2xl text-[#EF4444]" />
              <span className="text-[#ababab] text-xs sm:text-sm">Pending</span>
            </div>
            <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-[#f5f5f5] mb-1">
              {formatVND(paymentStatusBreakdown?.find(item => item._id === SPENDING_PAYMENT_STATUS.PENDING)?.totalAmount || 0)}
            </h3>
            <p className="text-[#ababab] text-xs sm:text-sm">Pending Payments</p>
          </div>

          <div className="bg-[#262626] rounded-lg p-4 sm:p-5 lg:p-6 border border-[#343434]">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <MdDateRange className="text-xl sm:text-2xl text-[#8B5CF6]" />
              <span className="text-[#ababab] text-xs sm:text-sm">Latest</span>
            </div>
            <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-[#f5f5f5] mb-1">
              {formatVND(latestMonth?.totalAmount || 0)}
            </h3>
            <p className="text-[#ababab] text-xs sm:text-sm">Latest Month</p>
          </div>
        </div>

        {/* Payment Status & Category Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
          <div className="bg-[#262626] rounded-lg p-4 sm:p-5 lg:p-6 border border-[#343434]">
            <h3 className="text-[#f5f5f5] font-semibold text-base sm:text-lg mb-3 sm:mb-4">Payment Status</h3>
            <div className="space-y-2 sm:space-y-3">
              {paymentStatusBreakdown?.map((item) => (
                <div key={item._id} className="flex items-center justify-between py-2 border-b border-[#343434] last:border-b-0">
                  <div className="flex-1 min-w-0">
                    <p className="text-[#f5f5f5] font-medium capitalize text-sm sm:text-base truncate">{item._id}</p>
                    <p className="text-[#ababab] text-xs sm:text-sm">{item.count} records</p>
                  </div>
                  <div className="text-right flex items-center gap-2">
                    <div>
                      <p className="text-[#f5f5f5] font-semibold text-sm sm:text-base">{formatVND(item.totalAmount)}</p>
                    </div>
                    <div className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full flex-shrink-0 ${
                      item._id === SPENDING_PAYMENT_STATUS.PAID ? 'bg-green-500' : 
                      item._id === SPENDING_PAYMENT_STATUS.PENDING ? 'bg-yellow-500' : 'bg-red-500'
                    }`}></div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#262626] rounded-lg p-4 sm:p-5 lg:p-6 border border-[#343434]">
            <h3 className="text-[#f5f5f5] font-semibold text-base sm:text-lg mb-3 sm:mb-4">Categories</h3>
            <div className="space-y-2 sm:space-y-3">
              {spendingByCategory?.length > 0 ? spendingByCategory.map((item) => (
                <div key={item._id} className="flex items-center justify-between py-2 border-b border-[#343434] last:border-b-0">
                  <div className="flex-1 min-w-0 pr-2">
                    <p className="text-[#f5f5f5] font-medium text-sm sm:text-base truncate">{item.categoryName}</p>
                    <p className="text-[#ababab] text-xs sm:text-sm">{item.count} records</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[#f5f5f5] font-semibold text-sm sm:text-base whitespace-nowrap">{formatVND(item.totalAmount)}</p>
                    <p className="text-[#ababab] text-xs">Avg: {formatVND(item.avgAmount)}</p>
                  </div>
                </div>
              )) : (
                <p className="text-[#ababab] text-center py-4 text-sm">No category data available</p>
              )}
            </div>
          </div>
        </div>

        {storeSummaries?.length > 0 && (
          <StoreSummariesTable
            title="Spending by Store"
            summaries={storeSummaries}
            columns={[
              { key: "totalAmount", label: "Total", format: (row) => formatVND(row.totalAmount || 0) },
              { key: "count", label: "Records" },
              { key: "pendingAmount", label: "Pending", format: (row) => formatVND(row.pendingAmount || 0) },
            ]}
          />
        )}

        {/* Top Vendors & Monthly Trend */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
          <div className="bg-[#262626] rounded-lg p-4 sm:p-5 lg:p-6 border border-[#343434]">
            <h3 className="text-[#f5f5f5] font-semibold text-base sm:text-lg mb-3 sm:mb-4">Top Vendors</h3>
            <div className="space-y-2 sm:space-y-3">
              {spendingByVendor?.length > 0 ? spendingByVendor.map((item) => (
                <div key={item._id} className="flex items-center justify-between py-2 border-b border-[#343434] last:border-b-0">
                  <div className="flex-1 min-w-0 pr-2">
                    <p className="text-[#f5f5f5] font-medium text-sm sm:text-base truncate">{item.vendorName}</p>
                    <p className="text-[#ababab] text-xs sm:text-sm">{item.count} records</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[#f5f5f5] font-semibold text-sm sm:text-base whitespace-nowrap">{formatVND(item.totalAmount)}</p>
                    <p className="text-[#ababab] text-xs">Avg: {formatVND(item.avgAmount)}</p>
                  </div>
                </div>
              )) : (
                <p className="text-[#ababab] text-center py-4 text-sm">No vendor data available</p>
              )}
            </div>
          </div>

          <div className="bg-[#262626] rounded-lg p-4 sm:p-5 lg:p-6 border border-[#343434]">
            <h3 className="text-[#f5f5f5] font-semibold text-base sm:text-lg mb-3 sm:mb-4">Monthly Trend</h3>
            <div className="space-y-2 sm:space-y-3">
              {monthlyTrend?.map((item, index) => (
                <div key={item._id ? `${item._id.year}-${item._id.month}` : index} className="flex items-center justify-between py-2 border-b border-[#343434] last:border-b-0">
                  <div className="flex-1 min-w-0 pr-2">
                    <p className="text-[#f5f5f5] font-medium text-sm sm:text-base">
                      {item._id
                        ? new Date(item._id.year, item._id.month - 1).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: window.innerWidth < 640 ? 'short' : 'long',
                            timeZone: 'Asia/Ho_Chi_Minh'
                          })
                        : "Unknown"}
                    </p>
                    <p className="text-[#ababab] text-xs sm:text-sm">{item.count} records</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[#f5f5f5] font-semibold text-sm sm:text-base whitespace-nowrap">{formatVND(item.totalAmount)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

SpendingAnalytics.propTypes = {
  dashboardData: PropTypes.shape({
    summary: PropTypes.shape({
      totalAmount: PropTypes.number,
      count: PropTypes.number
    }),
    spendingByCategory: PropTypes.arrayOf(PropTypes.object),
    spendingByVendor: PropTypes.arrayOf(PropTypes.object),
    monthlyTrend: PropTypes.arrayOf(PropTypes.object),
    paymentStatusBreakdown: PropTypes.arrayOf(PropTypes.object),
    storeSummaries: PropTypes.arrayOf(PropTypes.object),
    scope: PropTypes.string
  }),
  loading: PropTypes.bool,
  error: PropTypes.string,
  periodLabel: PropTypes.string
};

const Dashboard = () => {
  const navigate = useNavigate();
  const user = getStoredUser();
  const isOrgAdmin = isAdminRole(user?.role);
  const canManage = canManageStore(user?.role);
  const [activeTab, setActiveTab] = useState("Metrics");

  // Memoize buttons array to prevent recreation on every render
  const buttons = useMemo(() => [
    { label: "Add Category", icon: <MdCategory />, action: "category" },
    { label: "Add Dishes", icon: <BiSolidDish />, action: "dishes" },
    { label: "Add Topping", icon: <MdAddCircle />, action: "topping" },
    { label: "Add Promotion", icon: <MdLocalOffer />, action: "promotion" },
    { label: "Storage", icon: <MdStorage />, action: "storage" },
    ...(canManage ? [
      { label: "Spending", icon: <MdAccountBalanceWallet />, action: "spending" },
      { label: "Suppliers", icon: <MdBusiness />, action: "suppliers" }
    ] : []),
  ], [canManage]);

  // Memoize tabs array
  const tabs = useMemo(() => 
    ["Metrics", "Promotions", ...(canManage ? ["Spending", "Shift Checkout", "Salary", "Storage Analytics", "Material Variance", "Rewards", "Redeem Reward"] : [])],
    [canManage]
  );

  // Memoize date filter options (static, no dependencies needed)
  const dateFilterOptions = useMemo(() => [
    { value: "today", label: "Today", icon: <MdToday /> },
    { value: "week", label: "This Week", icon: <MdDateRange /> },
    { value: "month", label: "This Month", icon: <MdCalendarMonth /> },
    { value: "custom", label: "Custom Range", icon: <MdDateRange /> },
  ], []);
  
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isDishesModalOpen, setIsDishesModalOpen] = useState(false);
  const [dateFilter, setDateFilter] = useState("today");
  const [customDateRange, setCustomDateRange] = useState({
    startDate: "",
    endDate: ""
  });

  const spendingParams = useMemo(() => {
    const next = isOrgAdmin ? { scope: "all" } : {};
    const today = getTodayDateVietnam();

    if (dateFilter === "custom" && customDateRange.startDate && customDateRange.endDate) {
      next.startDate = customDateRange.startDate;
      next.endDate = customDateRange.endDate;
    } else if (dateFilter === "today") {
      next.startDate = today;
      next.endDate = today;
    } else if (dateFilter === "week") {
      const { start } = getDateRangeByPeriodVietnam("thisWeek");
      next.startDate = start;
      next.endDate = today;
    } else if (dateFilter === "month") {
      const { start } = getDateRangeByPeriodVietnam("thisMonth");
      next.startDate = start;
      next.endDate = today;
    }

    return next;
  }, [dateFilter, customDateRange, isOrgAdmin]);

  const periodLabel = dateFilterOptions.find((option) => option.value === dateFilter)?.label || "This Month";

  const {
    data: dashboardData,
    isLoading: dashboardLoading,
    error: dashboardError,
  } = useGetSpendingAnalyticsQuery(spendingParams, {
    skip: !canManage || activeTab !== "Spending",
  });

  useEffect(() => {
    document.title = "POS | Admin Dashboard";
  }, []);

  // Memoize callback functions to prevent unnecessary re-renders
  const handleOpenModal = useCallback((action) => {
    if (action === "category") setIsCategoryModalOpen(true);
    if (action === "dishes") setIsDishesModalOpen(true);
    if (action === "topping") navigate(ROUTES.TOPPINGS);
    if (action === "promotion") navigate(ROUTES.PROMOTIONS);
    if (action === "spending") navigate(ROUTES.SPENDING);
    if (action === "storage") navigate(ROUTES.STORAGE);
    if (action === "suppliers") navigate(ROUTES.SUPPLIERS);
  }, [navigate]);

  const handleDateFilterChange = useCallback((filterValue) => {
    setDateFilter(filterValue);
    if (filterValue !== "custom") {
      setCustomDateRange({ startDate: "", endDate: "" });
    }
  }, []);

  const handleCustomDateChange = useCallback((field, value) => {
    setCustomDateRange(prev => ({
      ...prev,
      [field]: value
    }));
  }, []);

  return (
    <div className="bg-[#1f1f1f] pb-20 min-h-screen">
      {/* Header Section with Action Buttons and Tabs */}
      <div className="container mx-auto py-4 sm:py-6 lg:py-8 px-4 md:px-6">
        {/* Title - Mobile Only */}
        <div className="mb-4 lg:hidden">
          <h1 className="text-xl font-bold text-[#f5f5f5]">Dashboard</h1>
          <p className="text-[#ababab] text-sm mt-1">Manage your restaurant</p>
        </div>

        {/* Action Buttons */}
        <div className="mb-4">
          <h2 className="text-[#ababab] text-xs uppercase tracking-wider mb-2 lg:hidden">Quick Actions</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap gap-2">
            {buttons.map(({ label, icon, action }) => {
              return (
                <button
                  key={action}
                  onClick={() => handleOpenModal(action)}
                  className="bg-[#1a1a1a] hover:bg-[#262626] px-3 py-2.5 sm:px-4 sm:py-3 rounded-lg text-[#f5f5f5] font-medium text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  {icon}
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-[#343434]">
          <h2 className="text-[#ababab] text-xs uppercase tracking-wider mb-2 lg:hidden">View</h2>
          <div className="flex gap-1 overflow-x-auto pb-2 -mb-px scrollbar-hide">
            {tabs.map((tab) => {
              return (
                <button
                  key={tab}
                  className={`
                    px-4 py-2.5 sm:px-6 sm:py-3 rounded-t-lg text-[#f5f5f5] font-medium text-sm whitespace-nowrap transition-colors flex-shrink-0 ${
                      activeTab === tab
                        ? "bg-[#262626] border-b-2 border-brand"
                        : "bg-[#1a1a1a] hover:bg-[#262626]"
                    }`}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Date Filter Section */}
      <div className="container mx-auto mb-4 px-4 sm:mb-6 md:px-6">
        <DateFilterBar
          className="mb-0"
          dateFilter={dateFilter}
          customDateRange={customDateRange}
          dateFilterOptions={dateFilterOptions}
          onFilterChange={handleDateFilterChange}
          onCustomDateChange={handleCustomDateChange}
        />
      </div>

      {activeTab === "Metrics" && (
        <Metrics 
          dateFilter={dateFilter}
          customDateRange={customDateRange}
        />
      )}
      {activeTab === "Promotions" && (
        <div className="container mx-auto px-4 md:px-6">
          <PromotionMetrics 
            dateFilter={dateFilter}
            customDateRange={customDateRange}
          />
        </div>
      )}
      {activeTab === "Spending" && canManage && (
        <SpendingAnalytics 
          dashboardData={dashboardData}
          loading={dashboardLoading}
          error={dashboardError?.data || (dashboardError ? "Failed to load analytics" : undefined)}
          periodLabel={periodLabel}
        />
      )}
      {activeTab === "Shift Checkout" && canManage && (
        <ShiftCheckoutDashboard
          dateFilter={dateFilter}
          customDateRange={customDateRange}
        />
      )}
      {activeTab === "Salary" && canManage && (
        <div className="container mx-auto px-4 md:px-6">
          <SalaryMetrics 
            dateFilter={dateFilter}
            customDateRange={customDateRange}
          />
        </div>
      )}

      {activeTab === "Storage Analytics" && canManage && (
        <StorageAnalytics 
          dateFilter={dateFilter}
          customDateRange={customDateRange}
        />
      )}

      {activeTab === "Material Variance" && canManage && (
        <MaterialVariance
          dateFilter={dateFilter}
          customDateRange={customDateRange}
        />
      )}

      {activeTab === "Rewards" && canManage && (
        <div className="container mx-auto px-4 md:px-6">
          <RewardsDashboard />
        </div>
      )}

      {activeTab === "Redeem Reward" && canManage && (
        <div className="container mx-auto px-4 md:px-6">
          <RedeemRewardDashboard
            dateFilter={dateFilter}
            customDateRange={customDateRange}
          />
        </div>
      )}

      {isCategoryModalOpen && <CategoryModal setIsCategoryModalOpen={setIsCategoryModalOpen} />}
      {isDishesModalOpen && <DishModal setIsDishesModalOpen={setIsDishesModalOpen} />}
    </div>
  );
};

export default Dashboard;
