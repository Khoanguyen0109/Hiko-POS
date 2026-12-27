import { memo } from "react";
import type { ReactElement } from "react";
import { MdOutput } from "react-icons/md";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/shared/LoadingState";
import RecordStatusBadge from "@/components/shared/RecordStatusBadge";
import { STORAGE_RECORD_STATUS, EXPORT_REASON_LABEL } from "@/constants/storage";
import { formatInstant } from "@/shared/lib/date";
import type { StorageExportListItem } from "@/types/storage";
import { CancelButton, EditButton } from "./RecordActionButtons";

const thClass = "px-4 py-3 text-left text-xs font-medium text-content-muted uppercase tracking-wider";
const tdClass = "px-4 py-3 text-sm text-content whitespace-nowrap";

interface ExportsSectionProps {
  exports: StorageExportListItem[];
  loading: boolean;
  onCancel: (id: string) => void;
  onEdit: (record: StorageExportListItem) => void;
}

/** Exports of the active store within the selected date range. */
export const ExportsSection = memo(({ exports, loading, onCancel, onEdit }: ExportsSectionProps): ReactElement => {
  if (loading) return <LoadingState message="Loading exports..." />;
  if (exports.length === 0) return <EmptyState icon={MdOutput} message="No exports found" />;

  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[700px]">
        <thead className="bg-surface-input">
          <tr>
            <th className={`${thClass} sticky left-0 bg-surface-input z-[1]`}>Item</th>
            <th className={thClass}>Qty</th>
            <th className={thClass}>Reason</th>
            <th className={thClass}>Exported By</th>
            <th className={thClass}>Date</th>
            <th className={thClass}>Status</th>
            <th className={`${thClass} text-right`}>Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {exports.map((r) => (
            <tr key={r._id} className="bg-surface-raised hover:bg-surface-input transition-colors">
              <td className={`${tdClass} sticky left-0 bg-surface-raised z-[1] shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)]`}>
                <span className="font-medium">{r.storageItemId?.name || "N/A"}</span>
              </td>
              <td className={tdClass}>
                {r.quantity} {r.unit}
              </td>
              <td className={tdClass}>{EXPORT_REASON_LABEL[r.reason] || r.reason || "N/A"}</td>
              <td className={tdClass}>{r.exportedBy?.userName || "N/A"}</td>
              <td className={tdClass}>{formatInstant(r.exportDate, "numeric")}</td>
              <td className={tdClass}>
                <RecordStatusBadge status={r.status} />
              </td>
              <td className={`${tdClass} text-right`}>
                {r.status !== STORAGE_RECORD_STATUS.CANCELLED && (
                  <div className="flex justify-end gap-2">
                    <EditButton onClick={() => onEdit(r)} />
                    <CancelButton onClick={() => onCancel(r._id)} />
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
ExportsSection.displayName = "ExportsSection";
