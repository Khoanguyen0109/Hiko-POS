import type { ReactElement } from "react";
import { MdClose } from "react-icons/md";
import RewardCategoryCounts from "@/features/orders/menu/RewardCategoryCounts";
import type { Order } from "@/types/order";
import type { RewardProgress } from "@/types/reward";
import { getAvatarName } from "@/utils";
import { CustomerSearch } from "./CustomerSearch";

interface CustomerPickerProps {
  customer: Order["customer"];
  progress: RewardProgress[] | undefined;
  disabled: boolean;
  onAssign: (customerId: string) => void;
  onCreate: (phone: string) => Promise<boolean>;
  onRemove: () => void;
}

export const CustomerPicker = ({
  customer,
  progress,
  disabled,
  onAssign,
  onCreate,
  onRemove,
}: CustomerPickerProps): ReactElement => (
  <div className="flex flex-col gap-2">
    <label className="text-content-muted text-xs font-medium">Customer</label>
    {customer ? (
      <div className="flex items-center gap-3 bg-surface-input rounded-lg p-3 border border-line">
        <div className="w-9 h-9 rounded-full bg-brand flex items-center justify-center text-content font-bold text-sm shrink-0">
          {getAvatarName(customer.name || customer.phone)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-content text-sm font-medium truncate">{customer.name || customer.phone}</p>
          <p className="text-content-muted text-xs">{customer.phone}</p>
          <RewardCategoryCounts className="mt-1" progress={progress} />
        </div>
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          className="text-content-muted hover:text-red-400 transition-colors"
          title="Remove customer"
        >
          <MdClose size={18} />
        </button>
      </div>
    ) : (
      <CustomerSearch onSelect={onAssign} onCreate={onCreate} />
    )}
  </div>
);
