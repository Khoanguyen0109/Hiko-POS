import { memo } from "react";
import type { ReactElement } from "react";
import { MdInput } from "react-icons/md";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/shared/LoadingState";
import RecordStatusBadge from "@/components/shared/RecordStatusBadge";
import { STORAGE_RECORD_STATUS, IMPORT_SOURCE_LABEL } from "@/constants/storage";
import { cn } from "@/shared/lib/cn";
import { formatInstant } from "@/shared/lib/date";
import type { StorageImportListItem } from "@/types/storage";
import { CancelButton } from "./RecordActionButtons";

const thClass = "px-4 py-3 text-left text-xs font-medium text-content-muted uppercase tracking-wider";
const tdClass = "px-4 py-3 text-sm text-content whitespace-nowrap";

interface ImportsSectionProps {
  imports: StorageImportListItem[];
  loading: boolean;
  onCancel: (id: string) => void;
}

/** Imports of the active store within the selected date range. */
export const ImportsSection = memo(({ imports, loading, onCancel }: ImportsSectionProps): ReactElement => {
  if (loading) return <LoadingState message="Loading imports..." />;
  if (imports.length === 0) return <EmptyState icon={MdInput} message="No imports found" />;

  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[820px]">
        <thead className="bg-surface-input">
          <tr>
            <th className={`${thClass} sticky left-0 bg-surface-input z-[1]`}>Item</th>
            <th className={thClass}>Qty</th>
            <th className={thClass}>Unit Cost</th>
            <th className={thClass}>Total</th>
            <th className={thClass}>Source</th>
            <th className={thClass}>Supplier</th>
            <th className={thClass}>Imported By</th>
            <th className={thClass}>Date</th>
            <th className={thClass}>Status</th>
            <th className={`${thClass} text-right`}>Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {imports.map((r) => (
            <tr key={r._id} className="bg-surface-raised hover:bg-surface-input transition-colors">
              <td className={`${tdClass} sticky left-0 bg-surface-raised z-[1] shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)]`}>
                <span className="font-medium">{r.storageItemId?.name || "N/A"}</span>
              </td>
              <td className={tdClass}>
                {r.quantity} {r.unit}
              </td>
              <td className={tdClass}>{r.unitCost?.toLocaleString("vi-VN")}</td>
              <td className={cn(tdClass, "text-brand font-semibold")}>{r.totalCost?.toLocaleString("vi-VN")}</td>
              <td className={tdClass}>{IMPORT_SOURCE_LABEL[r.source] || r.source || "Supplier"}</td>
              <td className={tdClass}>{r.supplierName || "—"}</td>
              <td className={tdClass}>{r.importedBy?.userName || r.importedBy?.userId?.name || "N/A"}</td>
              <td className={tdClass}>{formatInstant(r.importDate, "numeric")}</td>
              <td className={tdClass}>
                <RecordStatusBadge status={r.status} />
              </td>
              <td className={`${tdClass} text-right`}>{r.status !== STORAGE_RECORD_STATUS.CANCELLED && <CancelButton onClick={() => onCancel(r._id)} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
ImportsSection.displayName = "ImportsSection";
