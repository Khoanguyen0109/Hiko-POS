import { memo } from "react";
import type { ReactElement } from "react";
import { MdSwapHoriz } from "react-icons/md";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/shared/LoadingState";
import RecordStatusBadge from "@/components/shared/RecordStatusBadge";
import { formatInstant } from "@/shared/lib/date";
import type { StorageRecordStatus } from "@/constants/storage";

const thClass = "px-4 py-3 text-left text-xs font-medium text-content-muted uppercase tracking-wider";
const tdClass = "px-4 py-3 text-sm text-content whitespace-nowrap";

/** One store-to-store import or export, shown as a single transfer. */
export interface TransferRow {
  id: string;
  direction: "in" | "out";
  itemName: string;
  quantity: number;
  unit: string;
  fromStore: string;
  toStore: string;
  date: string;
  by: string;
  status: StorageRecordStatus;
}

interface TransfersSectionProps {
  rows: TransferRow[];
  loading: boolean;
}

/** Store-to-store transfers within the selected date range, combining the matching imports and exports. */
export const TransfersSection = memo(({ rows, loading }: TransfersSectionProps): ReactElement => {
  if (loading) return <LoadingState message="Loading transfers..." />;
  if (rows.length === 0) return <EmptyState icon={MdSwapHoriz} message="No store-to-store transfers found" />;

  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[760px]">
        <thead className="bg-surface-input">
          <tr>
            <th className={`${thClass} sticky left-0 bg-surface-input z-[1]`}>Item</th>
            <th className={thClass}>Direction</th>
            <th className={thClass}>Qty</th>
            <th className={thClass}>From</th>
            <th className={thClass}>To</th>
            <th className={thClass}>By</th>
            <th className={thClass}>Date</th>
            <th className={thClass}>Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.id} className="bg-surface-raised hover:bg-surface-input transition-colors">
              <td className={`${tdClass} sticky left-0 bg-surface-raised z-[1] shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)]`}>
                <span className="font-medium">{r.itemName}</span>
              </td>
              <td className={tdClass}>
                <span className={r.direction === "out" ? "text-orange-400" : "text-green-400"}>{r.direction === "out" ? "Out" : "In"}</span>
              </td>
              <td className={tdClass}>
                {r.quantity} {r.unit}
              </td>
              <td className={tdClass}>{r.fromStore}</td>
              <td className={tdClass}>{r.toStore}</td>
              <td className={tdClass}>{r.by}</td>
              <td className={tdClass}>{formatInstant(r.date, "numeric")}</td>
              <td className={tdClass}>
                <RecordStatusBadge status={r.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
TransfersSection.displayName = "TransfersSection";
