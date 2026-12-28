import { useEffect } from "react";
import type { ReactElement } from "react";
import { useNavigate } from "react-router-dom";
import HomeHeader from "@/features/dashboard/home/HomeHeader";
import { DiscountSummaryCard } from "@/features/dashboard/home/DiscountSummaryCard";
import { LowStockAlert } from "@/features/dashboard/home/LowStockAlert";
import { OrderStatsCards } from "@/features/dashboard/home/OrderStatsCards";
import RecentOrders from "@/features/dashboard/home/RecentOrders";
import { useHomeData } from "@/features/dashboard/home/useHomeData";
import { VendorBreakdownCard } from "@/features/dashboard/home/VendorBreakdownCard";
import { ROUTES } from "@/constants";
import { useV2Ui } from "@/shared/hooks/useV2Ui";

const Home = (): ReactElement => {
  const navigate = useNavigate();
  const { v2UiEnabled } = useV2Ui();
  const { loading, todayStats, dayChanges, sortedLowStock } = useHomeData();

  useEffect(() => {
    document.title = "POS | Home";
  }, []);

  return (
    <section className="bg-surface-raised pb-20 flex flex-col h-auto lg:flex-row gap-3">
      <div className="flex-1 lg:flex-[3]">
        <HomeHeader />

        <OrderStatsCards loading={loading} todayStats={todayStats} dayChanges={dayChanges} />
        <DiscountSummaryCard loading={loading} todayStats={todayStats} />
        <VendorBreakdownCard loading={loading} todayStats={todayStats} />
        <LowStockAlert
          items={sortedLowStock}
          v2UiEnabled={v2UiEnabled}
          onOpenStorage={() => navigate(ROUTES.STORAGE)}
        />

        <RecentOrders />
      </div>
    </section>
  );
};

export default Home;
