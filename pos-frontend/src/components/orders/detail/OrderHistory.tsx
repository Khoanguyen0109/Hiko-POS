import type { ReactElement } from "react";
import { MdHistory } from "react-icons/md";
import { formatInstantLocal } from "@/shared/lib/date";
import { formatVND } from "@/shared/lib/money";
import type { OrderChangeDetails, OrderHistoryEntry } from "@/types/order";
import { getTotalChange, hasItemChanges } from "./orderHistoryDetails";
import { SummaryPanel } from "./SummaryPanel";

const TYPE_CLASSES: Partial<Record<string, string>> = {
  order_created: "bg-teal-900/30 text-teal-300",
  items_updated: "bg-blue-900/30 text-blue-300",
  status_changed: "bg-purple-900/30 text-purple-300",
  payment_updated: "bg-green-900/30 text-green-300",
  vendor_updated: "bg-amber-900/30 text-amber-300",
};

interface ChangedLinesProps {
  title: string;
  color: string;
  lines: string[] | undefined;
}

const ChangedLines = ({ title, color, lines }: ChangedLinesProps): ReactElement | null => {
  if (!lines?.length) return null;
  return (
    <div>
      <span className={`${color} font-medium`}>{title}:</span>
      <ul className="mt-0.5 space-y-0.5 text-content">
        {lines.map((line, index) => (
          <li key={index}>• {line}</li>
        ))}
      </ul>
    </div>
  );
};

interface ItemChangesProps {
  description: string;
  details: OrderChangeDetails;
}

const ItemChanges = ({ description, details }: ItemChangesProps): ReactElement => {
  const { added, updated, removed } = details;
  const total = getTotalChange(details);
  return (
    <>
      <div className="flex items-center justify-between">
        <span className="text-content text-sm font-medium">{description}</span>
        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-900/30 text-blue-300">items updated</span>
      </div>
      <div className="space-y-2 text-sm">
        <ChangedLines
          title="Added"
          color="text-green-400"
          lines={added?.map(({ name, quantity }) => `${name} ×${quantity}`)}
        />
        <ChangedLines
          title="Updated"
          color="text-blue-400"
          lines={updated?.map(({ name, from, to }) => `${name}: ${from} → ${to}`)}
        />
        <ChangedLines
          title="Removed"
          color="text-red-400"
          lines={removed?.map(({ name, quantity }) => `${name} ×${quantity}`)}
        />
        {total && (
          <div className="pt-2 mt-2 border-t border-line">
            <span className="text-brand font-medium">Total:</span>
            <span className="text-content ml-1">{`${formatVND(total.from)} → ${formatVND(total.to)}`}</span>
          </div>
        )}
      </div>
    </>
  );
};

interface OrderHistoryProps {
  entries: OrderHistoryEntry[];
}

export const OrderHistory = ({ entries }: OrderHistoryProps): ReactElement => (
  <SummaryPanel title="Change History" icon={<MdHistory size={20} className="text-brand" />}>
    <div className="space-y-3 max-h-80 overflow-y-auto">
      {entries.map(({ changeType, description, details, changedBy, timestamp }, index) => (
        <div key={index} className="flex flex-col gap-2 p-3 rounded-lg bg-surface-input border border-line">
          {changeType === "items_updated" && hasItemChanges(details) ? (
            <ItemChanges description={description} details={details} />
          ) : (
            <>
              <p className="text-content text-sm">{description}</p>
              {changeType && (
                <span
                  className={`inline-flex w-fit text-xs px-2 py-0.5 rounded-full ${
                    TYPE_CLASSES[changeType] ?? "bg-line text-content-muted"
                  }`}
                >
                  {changeType.replace(/_/g, " ")}
                </span>
              )}
            </>
          )}
          <div className="flex items-center justify-between text-xs text-content-muted pt-1">
            <span>{changedBy?.userName ? `by ${changedBy.userName}` : "System"}</span>
            <span>{formatInstantLocal(timestamp, "shortDateTime")}</span>
          </div>
        </div>
      ))}
    </div>
  </SummaryPanel>
);
