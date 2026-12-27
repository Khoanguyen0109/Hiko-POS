import PropTypes from "prop-types";
import { useGetStorageVarianceMovementsQuery } from "@/redux/api/endpoints";
import RecordStatusBadge from "@/components/shared/RecordStatusBadge";
import {
  IMPORT_SOURCE,
  IMPORT_SOURCE_LABEL,
  EXPORT_REASON,
  EXPORT_REASON_LABEL,
} from "@/constants/storage";
import { cn } from "@/shared/lib/cn";
import { formatInstantDateTime } from "@/shared/lib/date";
import { formatVND } from "@/shared/lib/money";

const formatQty = (qty) => Number(Number(qty || 0).toFixed(3));

// This table writes its labels in sentence case, unlike the storage page.
const MOVEMENT_SOURCE_LABEL = {
    ...IMPORT_SOURCE_LABEL,
    [IMPORT_SOURCE.FROM_STORE]: "From store",
};

const MOVEMENT_REASON_LABEL = {
    ...EXPORT_REASON_LABEL,
    [EXPORT_REASON.TO_STORE]: "To store",
};

const dash = (value) => (value ? value : "—");

const thClass = "text-left py-2 px-2 text-[#8d8d8d] text-[11px] font-medium whitespace-nowrap";
const tdClass = "py-2 px-2 text-content text-xs align-top";

const MovementTable = ({ title, empty, children }) => (
    <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-content-muted mb-2">{title}</p>
        {empty ? (
            <p className="text-xs text-[#8d8d8d] mb-1">{empty}</p>
        ) : (
            <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[880px]">{children}</table>
            </div>
        )}
    </div>
);

MovementTable.propTypes = {
    title: PropTypes.string.isRequired,
    empty: PropTypes.string,
    children: PropTypes.node,
};

const VarianceMovements = ({ storeId, storageItemId, startDate, endDate, scopeAll }) => {
    const { data, isLoading, isFetching, error } = useGetStorageVarianceMovementsQuery({
        storeId,
        storageItemId,
        startDate,
        endDate,
        scope: scopeAll ? "all" : undefined,
    });

    if (isLoading || (isFetching && !data)) {
        return <p className="text-xs text-content-muted py-2">Loading imports and exports...</p>;
    }

    if (error) {
        return (
            <p className="text-xs text-red-400 py-2">
                {error?.data || "Failed to load imports and exports"}
            </p>
        );
    }

    const imports = data?.imports || [];
    const exports = data?.exports || [];

    return (
        <div className="space-y-4 py-1">
            <p className="text-[11px] text-[#8d8d8d]">
                Same period as this variance. Actual qty uses completed production exports only.
            </p>
            <MovementTable title="Imports" empty={imports.length === 0 ? "No imports in this period." : ""}>
                <thead>
                    <tr className="border-b border-line bg-surface">
                        <th className={thClass}>Import no</th>
                        <th className={thClass}>Qty</th>
                        <th className={thClass}>Unit cost</th>
                        <th className={thClass}>Total</th>
                        <th className={thClass}>Source</th>
                        <th className={thClass}>Supplier</th>
                        <th className={thClass}>Invoice</th>
                        <th className={thClass}>From store</th>
                        <th className={thClass}>Date</th>
                        <th className={thClass}>Status</th>
                        <th className={thClass}>Imported by</th>
                        <th className={thClass}>Notes</th>
                    </tr>
                </thead>
                <tbody>
                    {imports.map((row) => (
                        <tr key={row.id} className="border-b border-surface-hover last:border-0">
                            <td className={`${tdClass} font-medium whitespace-nowrap`}>{row.importNumber}</td>
                            <td className={`${tdClass} whitespace-nowrap`}>{formatQty(row.quantity)} {row.unit}</td>
                            <td className={tdClass}>{formatVND(row.unitCost)}</td>
                            <td className={cn(tdClass, "text-brand font-medium")}>{formatVND(row.totalCost)}</td>
                            <td className={tdClass}>{MOVEMENT_SOURCE_LABEL[row.source] || row.source || "—"}</td>
                            <td className={tdClass}>{dash(row.supplierName)}</td>
                            <td className={tdClass}>{dash(row.supplierInvoice)}</td>
                            <td className={tdClass}>{dash(row.sourceStoreName)}</td>
                            <td className={`${tdClass} whitespace-nowrap`}>{formatInstantDateTime(row.importDate, "numeric") || "—"}</td>
                            <td className={tdClass}>{row.status ? <RecordStatusBadge status={row.status} /> : "—"}</td>
                            <td className={tdClass}>{dash(row.importedBy)}</td>
                            <td className={`${tdClass} max-w-[180px]`} title={row.notes || undefined}>{dash(row.notes)}</td>
                        </tr>
                    ))}
                </tbody>
            </MovementTable>
            <MovementTable title="Exports" empty={exports.length === 0 ? "No exports in this period." : ""}>
                <thead>
                    <tr className="border-b border-line bg-surface">
                        <th className={thClass}>Export no</th>
                        <th className={thClass}>Qty</th>
                        <th className={thClass}>Reason</th>
                        <th className={thClass}>To store</th>
                        <th className={thClass}>Date</th>
                        <th className={thClass}>Status</th>
                        <th className={thClass}>Exported by</th>
                        <th className={thClass}>Notes</th>
                    </tr>
                </thead>
                <tbody>
                    {exports.map((row) => (
                        <tr key={row.id} className="border-b border-surface-hover last:border-0">
                            <td className={`${tdClass} font-medium whitespace-nowrap`}>{row.exportNumber}</td>
                            <td className={`${tdClass} whitespace-nowrap`}>{formatQty(row.quantity)} {row.unit}</td>
                            <td className={tdClass}>{MOVEMENT_REASON_LABEL[row.reason] || row.reason || "—"}</td>
                            <td className={tdClass}>{dash(row.destinationStoreName)}</td>
                            <td className={`${tdClass} whitespace-nowrap`}>{formatInstantDateTime(row.exportDate, "numeric") || "—"}</td>
                            <td className={tdClass}>{row.status ? <RecordStatusBadge status={row.status} /> : "—"}</td>
                            <td className={tdClass}>{dash(row.exportedBy)}</td>
                            <td className={`${tdClass} max-w-[180px]`} title={row.notes || undefined}>{dash(row.notes)}</td>
                        </tr>
                    ))}
                </tbody>
            </MovementTable>
        </div>
    );
};

VarianceMovements.propTypes = {
    storeId: PropTypes.string.isRequired,
    storageItemId: PropTypes.string.isRequired,
    startDate: PropTypes.string,
    endDate: PropTypes.string,
    scopeAll: PropTypes.bool,
};

export default VarianceMovements;
