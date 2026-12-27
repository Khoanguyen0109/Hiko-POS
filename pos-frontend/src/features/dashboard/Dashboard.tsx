import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { BiSolidDish } from "react-icons/bi";
import {
  MdAccountBalanceWallet,
  MdAddCircle,
  MdBusiness,
  MdCalendarMonth,
  MdCategory,
  MdDateRange,
  MdLocalOffer,
  MdStorage,
  MdToday,
} from "react-icons/md";
import { useNavigate } from "react-router-dom";
import CategoryModal from "@/features/catalog/categories/CategoryModal";
import DishModal from "@/features/catalog/dishes/DishModal";
import MaterialVariance from "@/features/dashboard/metrics/MaterialVariance";
import Metrics from "@/features/dashboard/metrics/Metrics";
import PromotionMetrics from "@/features/dashboard/metrics/PromotionMetrics";
import RedeemRewardDashboard from "@/features/campaigns/dashboard/RedeemRewardDashboard";
import RewardsDashboard from "@/features/dashboard/metrics/RewardsDashboard";
import SalaryMetrics from "@/features/dashboard/metrics/SalaryMetrics";
import ShiftCheckoutDashboard from "@/features/dashboard/metrics/ShiftCheckoutDashboard";
import { SpendingAnalyticsSection } from "@/features/dashboard/metrics/SpendingAnalyticsSection";
import StorageAnalytics from "@/features/dashboard/metrics/StorageAnalytics";
import { useDashboardSpending } from "@/features/dashboard/metrics/useDashboardSpending";
import DateFilterBar from "@/components/shared/DateFilterBar";
import { ROUTES } from "@/constants";
import { useAuthRole } from "@/shared/hooks/useAuthRole";

type QuickAction = "category" | "dishes" | "topping" | "promotion" | "spending" | "storage" | "suppliers";

const Dashboard = (): ReactElement => {
  const navigate = useNavigate();
  const { canManageStore: canManage } = useAuthRole();
  const [activeTab, setActiveTab] = useState("Metrics");

  const buttons = useMemo(
    () => [
      { label: "Add Category", icon: <MdCategory />, action: "category" as QuickAction },
      { label: "Add Dishes", icon: <BiSolidDish />, action: "dishes" as QuickAction },
      { label: "Add Topping", icon: <MdAddCircle />, action: "topping" as QuickAction },
      { label: "Add Promotion", icon: <MdLocalOffer />, action: "promotion" as QuickAction },
      { label: "Storage", icon: <MdStorage />, action: "storage" as QuickAction },
      ...(canManage
        ? [
            { label: "Spending", icon: <MdAccountBalanceWallet />, action: "spending" as QuickAction },
            { label: "Suppliers", icon: <MdBusiness />, action: "suppliers" as QuickAction },
          ]
        : []),
    ],
    [canManage]
  );

  const tabs = useMemo(
    () => [
      "Metrics",
      "Promotions",
      ...(canManage
        ? ["Spending", "Shift Checkout", "Salary", "Storage Analytics", "Material Variance", "Rewards", "Redeem Reward"]
        : []),
    ],
    [canManage]
  );

  const dateFilterOptions = useMemo(
    () => [
      { value: "today", label: "Today", icon: <MdToday /> },
      { value: "week", label: "This Week", icon: <MdDateRange /> },
      { value: "month", label: "This Month", icon: <MdCalendarMonth /> },
      { value: "custom", label: "Custom Range", icon: <MdDateRange /> },
    ],
    []
  );

  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isDishesModalOpen, setIsDishesModalOpen] = useState(false);
  const [dateFilter, setDateFilter] = useState("today");
  const [customDateRange, setCustomDateRange] = useState({ startDate: "", endDate: "" });

  const spending = useDashboardSpending({ dateFilter, customDateRange }, activeTab);
  const periodLabel = dateFilterOptions.find((option) => option.value === dateFilter)?.label ?? "This Month";

  useEffect(() => {
    document.title = "POS | Admin Dashboard";
  }, []);

  const handleOpenModal = useCallback(
    (action: QuickAction) => {
      if (action === "category") setIsCategoryModalOpen(true);
      if (action === "dishes") setIsDishesModalOpen(true);
      if (action === "topping") navigate(ROUTES.TOPPINGS);
      if (action === "promotion") navigate(ROUTES.PROMOTIONS);
      if (action === "spending") navigate(ROUTES.SPENDING);
      if (action === "storage") navigate(ROUTES.STORAGE);
      if (action === "suppliers") navigate(ROUTES.SUPPLIERS);
    },
    [navigate]
  );

  const handleDateFilterChange = useCallback((filterValue: string) => {
    setDateFilter(filterValue);
    if (filterValue !== "custom") setCustomDateRange({ startDate: "", endDate: "" });
  }, []);

  const handleCustomDateChange = useCallback((field: "startDate" | "endDate", value: string) => {
    setCustomDateRange((prev) => ({ ...prev, [field]: value }));
  }, []);

  return (
    <div className="bg-surface-raised pb-20 min-h-screen">
      <div className="container mx-auto py-4 sm:py-6 lg:py-8 px-4 md:px-6">
        <div className="mb-4 lg:hidden">
          <h1 className="text-xl font-bold text-content">Dashboard</h1>
          <p className="text-content-muted text-sm mt-1">Manage your restaurant</p>
        </div>

        <div className="mb-4">
          <h2 className="text-content-muted text-xs uppercase tracking-wider mb-2 lg:hidden">Quick Actions</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap gap-2">
            {buttons.map(({ label, icon, action }) => (
              <button
                key={action}
                onClick={() => handleOpenModal(action)}
                className="bg-surface hover:bg-surface-input px-3 py-2.5 sm:px-4 sm:py-3 rounded-lg text-content font-medium text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors"
              >
                {icon}
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="border-b border-line">
          <h2 className="text-content-muted text-xs uppercase tracking-wider mb-2 lg:hidden">View</h2>
          <div className="flex gap-1 overflow-x-auto pb-2 -mb-px scrollbar-hide">
            {tabs.map((tab) => (
              <button
                key={tab}
                className={`px-4 py-2.5 sm:px-6 sm:py-3 rounded-t-lg text-content font-medium text-sm whitespace-nowrap transition-colors flex-shrink-0 ${
                  activeTab === tab ? "bg-surface-input border-b-2 border-brand" : "bg-surface hover:bg-surface-input"
                }`}
                onClick={() => setActiveTab(tab)}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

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

      {activeTab === "Metrics" && <Metrics dateFilter={dateFilter} customDateRange={customDateRange} />}

      {activeTab === "Promotions" && (
        <div className="container mx-auto px-4 md:px-6">
          <PromotionMetrics dateFilter={dateFilter} customDateRange={customDateRange} />
        </div>
      )}

      {activeTab === "Spending" && canManage && (
        <SpendingAnalyticsSection
          dashboardData={spending.data}
          loading={spending.isLoading}
          error={spending.error}
          periodLabel={periodLabel}
        />
      )}

      {activeTab === "Shift Checkout" && canManage && (
        <ShiftCheckoutDashboard dateFilter={dateFilter} customDateRange={customDateRange} />
      )}

      {activeTab === "Salary" && canManage && (
        <div className="container mx-auto px-4 md:px-6">
          <SalaryMetrics dateFilter={dateFilter} customDateRange={customDateRange} />
        </div>
      )}

      {activeTab === "Storage Analytics" && canManage && (
        <StorageAnalytics dateFilter={dateFilter} customDateRange={customDateRange} />
      )}

      {activeTab === "Material Variance" && canManage && (
        <MaterialVariance dateFilter={dateFilter} customDateRange={customDateRange} />
      )}

      {activeTab === "Rewards" && canManage && (
        <div className="container mx-auto px-4 md:px-6">
          <RewardsDashboard />
        </div>
      )}

      {activeTab === "Redeem Reward" && canManage && (
        <div className="container mx-auto px-4 md:px-6">
          <RedeemRewardDashboard dateFilter={dateFilter} customDateRange={customDateRange} />
        </div>
      )}

      {isCategoryModalOpen && <CategoryModal setIsCategoryModalOpen={setIsCategoryModalOpen} />}
      {isDishesModalOpen && <DishModal onClose={() => setIsDishesModalOpen(false)} />}
    </div>
  );
};

export default Dashboard;
