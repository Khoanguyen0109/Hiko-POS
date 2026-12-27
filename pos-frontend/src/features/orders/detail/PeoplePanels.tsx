import type { ReactElement } from "react";
import { MdPerson } from "react-icons/md";
import RewardCategoryCounts from "@/features/orders/menu/RewardCategoryCounts";
import type { Order } from "@/types/order";
import type { RewardProgress } from "@/types/reward";
import { SummaryPanel } from "./SummaryPanel";

interface CustomerPanelProps {
  customer: NonNullable<Order["customer"]>;
  progress: RewardProgress[] | undefined;
}

export const CustomerPanel = ({ customer, progress }: CustomerPanelProps): ReactElement => (
  <SummaryPanel title="Customer" icon={<MdPerson size={20} className="text-brand" />}>
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 bg-brand rounded-full flex items-center justify-center flex-shrink-0">
        <span className="text-content font-bold text-sm">
          {(customer.name || customer.phone || "?").charAt(0).toUpperCase()}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-content font-medium truncate">{customer.name || customer.phone}</p>
        <p className="text-content-muted text-sm">{customer.phone}</p>
        {customer.nickname && <p className="text-content-muted text-xs">{`"${customer.nickname}"`}</p>}
        <RewardCategoryCounts className="mt-2" progress={progress} />
      </div>
    </div>
  </SummaryPanel>
);

interface CreatedByPanelProps {
  userName: string;
}

export const CreatedByPanel = ({ userName }: CreatedByPanelProps): ReactElement => (
  <SummaryPanel title="Created By">
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 bg-brand rounded-full flex items-center justify-center">
        <span className="text-content font-bold text-sm">{userName.charAt(0).toUpperCase()}</span>
      </div>
      <div>
        <p className="text-content font-medium">{userName}</p>
        <p className="text-content-muted text-sm">Staff Member</p>
      </div>
    </div>
  </SummaryPanel>
);
