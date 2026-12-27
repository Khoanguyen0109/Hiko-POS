import { useEffect } from "react";
import type { ReactElement } from "react";
import { useNavigate } from "react-router-dom";
import HomeHeader from "@/components/v2/HomeHeader";
import { DiscountSummaryCard } from "@/components/home/DiscountSummaryCard";
import { LowStockAlert } from "@/components/home/LowStockAlert";
import { OrderStatsCards } from "@/components/home/OrderStatsCards";
import RecentOrders from "@/components/home/RecentOrders";
import { useHomeData } from "@/components/home/useHomeData";
import { VendorBreakdownCard } from "@/components/home/VendorBreakdownCard";
import { ROUTES } from "@/constants";
import { useV2Ui } from "@/hooks/useV2Ui";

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
