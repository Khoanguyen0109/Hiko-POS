import type { ReactElement } from "react";
import { BsCashCoin } from "react-icons/bs";
import { GrInProgress } from "react-icons/gr";
import { MdAccessTime, MdAccountBalance, MdLocalOffer, MdMoney, MdRestaurantMenu } from "react-icons/md";
import { formatVND } from "@/shared/lib/money";
import MiniCard from "./MiniCard";
import type { DayChanges, OrderStats } from "./useHomeData";

interface OrderStatsCardsProps {
  loading: boolean;
  todayStats: OrderStats;
  dayChanges: DayChanges | null;
}

/** The two rows of mini stat cards: earnings, orders, in-progress and dishes, then cash, banking and discount. */
export const OrderStatsCards = ({ loading, todayStats, dayChanges }: OrderStatsCardsProps): ReactElement => (
  <>
    <div className="flex flex-col sm:flex-row items-stretch w-full gap-3 px-4 sm:px-8 mt-4">
      <MiniCard
        title="Total Earnings"
        icon={<BsCashCoin />}
        number={loading ? "..." : todayStats.totalEarnings}
        change={dayChanges?.totalEarnings}
      />
      <MiniCard
        title="Total Orders"
        icon={<GrInProgress />}
        number={loading ? "..." : todayStats.totalOrders}
        change={dayChanges?.totalOrders}
      />
      <MiniCard
        title="In Progress"
        icon={<MdAccessTime />}
        number={loading ? "..." : formatVND(todayStats.totalInProgressValue)}
      />
      <MiniCard
        title="Dishes Ordered"
        icon={<MdRestaurantMenu />}
        number={loading ? "..." : todayStats.totalDishesOrdered}
        change={dayChanges?.totalDishesOrdered}
      />
    </div>

    <div className="flex flex-col sm:flex-row items-stretch w-full gap-3 px-4 sm:px-8 mt-4">
      <MiniCard
        title="Total Cash"
        icon={<MdMoney />}
        number={loading ? "..." : formatVND(todayStats.totalCash)}
        change={dayChanges?.totalCash}
      />
      <MiniCard
        title="Total Banking"
        icon={<MdAccountBalance />}
        number={loading ? "..." : formatVND(todayStats.totalBanking)}
        change={dayChanges?.totalBanking}
      />
      <MiniCard
        title="Total Discount"
        icon={<MdLocalOffer />}
        number={loading ? "..." : formatVND(todayStats.totalDiscount)}
        change={dayChanges?.totalDiscount}
      />
    </div>
  </>
);
