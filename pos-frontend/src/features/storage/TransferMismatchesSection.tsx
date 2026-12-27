import type { ChangeEvent, ReactElement, ReactNode } from "react";
import { MdWarning } from "react-icons/md";
import ErrorBanner from "@/components/shared/ErrorBanner";
import FullScreenLoader from "@/components/shared/FullScreenLoader";
import { formatInstantDateTime } from "@/shared/lib/date";
import type { CalendarDay } from "@/shared/lib/date";
import { getErrorMessage } from "@/shared/lib/apiError";
import type { StorageMovementRow, StorageTransferMismatches } from "@/types/storage";

const thClass = "px-4 py-3 text-left text-xs font-medium text-content-muted uppercase tracking-wider";
const tdClass = "px-4 py-3 text-sm text-content whitespace-nowrap";

const formatQty = (value: number | undefined): string => {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return number.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
};

const formatWhen = (value: string): string => formatInstantDateTime(value, "timeFirst") || "—";

const formatAge = (hours: number | undefined): string => {
  const whole = Number(hours) || 0;
  if (whole < 1) return "Under 1 hour";
  if (whole < 24) return whole === 1 ? "1 hour" : `${whole} hours`;
  const days = Math.floor(whole / 24);
  return days === 1 ? "1 day" : `${days} days`;
};

const MovementTable = ({
  rows,
  extraHeader,
  renderExtra,
}: {
  rows: StorageMovementRow[] | undefined;
  extraHeader: string;
  renderExtra: (row: StorageMovementRow) => ReactNode;
}): ReactElement => {
  if (!rows?.length) {
    return <p className="text-sm text-content-muted">None in this date range.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[880px]">
        <thead className="bg-surface-input">
          <tr>
            <th className={thClass}>Item</th>
            <th className={thClass}>Code</th>
            <th className={thClass}>Qty</th>
            <th className={thClass}>From</th>
            <th className={thClass}>To</th>
            <th className={thClass}>When</th>
            <th className={thClass}>Record</th>
            <th className={thClass}>{extraHeader}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.id} className="bg-surface-raised">
              <td className={tdClass}>{row.itemName}</td>
              <td className={tdClass}>{row.itemCode}</td>
              <td className={tdClass}>
                {formatQty(row.quantity)} {row.unit}
              </td>
              <td className={tdClass}>{row.sourceStoreName}</td>
              <td className={tdClass}>{row.destinationStoreName}</td>
              <td className={tdClass}>{formatWhen(row.date)}</td>
              <td className={tdClass}>{row.number}</td>
              <td className={tdClass}>{renderExtra(row)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

interface TransferMismatchesSectionProps {
  from: CalendarDay;
  onFromChange: (value: CalendarDay) => void;
  to: CalendarDay;
  onToChange: (value: CalendarDay) => void;
  rangeInvalid: boolean;
  loading: boolean;
  error?: { data?: unknown };
  mismatches?: StorageTransferMismatches;
}

/** The "transfer gaps" tab: a date range, and the exports and imports that do not match within it. */
export const TransferMismatchesSection = ({
  from,
  onFromChange,
  to,
  onToChange,
  rangeInvalid,
  loading,
  error,
  mismatches,
}: TransferMismatchesSectionProps): ReactElement => (
  <div className="w-full space-y-8 px-6 py-6">
    <div className="flex flex-wrap items-end gap-3">
      <label className="text-sm text-content-muted">
        From
        <input
          type="date"
          value={from}
          onChange={(event: ChangeEvent<HTMLInputElement>) => onFromChange(event.target.value)}
          className="mt-1 block rounded-lg border border-line bg-surface-raised px-3 py-2 text-content"
        />
      </label>
      <label className="text-sm text-content-muted">
        To
        <input
          type="date"
          value={to}
          onChange={(event: ChangeEvent<HTMLInputElement>) => onToChange(event.target.value)}
          className="mt-1 block rounded-lg border border-line bg-surface-raised px-3 py-2 text-content"
        />
      </label>
    </div>
    {rangeInvalid ? <ErrorBanner message="Start date must be on or before end date" /> : null}
    {error ? <ErrorBanner message={getErrorMessage(error, "Failed to load transfer gaps")} /> : null}
    {loading ? <FullScreenLoader /> : null}

    {!loading && !rangeInvalid && mismatches ? (
      <>
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-red-200">
            <MdWarning />
            Not received ({mismatches.notReceived?.length || 0})
          </h2>
          <p className="text-sm text-content-muted">
            Exported to another store, and that store has no matching import yet. Find the stock or record the import.
          </p>
          <MovementTable
            rows={mismatches.notReceived}
            extraHeader="Age"
            renderExtra={(row) => (
              <span className={(row.ageHours ?? 0) >= 48 ? "font-semibold text-red-300" : "text-amber-100"}>{formatAge(row.ageHours)}</span>
            )}
          />
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-content">Import with no export ({mismatches.importWithoutExport?.length || 0})</h2>
          <MovementTable rows={mismatches.importWithoutExport} extraHeader="" renderExtra={() => "—"} />
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-content">Quantity differs ({mismatches.quantityDiffers?.length || 0})</h2>
          {(mismatches.quantityDiffers || []).length === 0 ? (
            <p className="text-sm text-content-muted">None in this date range.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[880px]">
                <thead className="bg-surface-input">
                  <tr>
                    <th className={thClass}>Item</th>
                    <th className={thClass}>From</th>
                    <th className={thClass}>To</th>
                    <th className={thClass}>Exported</th>
                    <th className={thClass}>Imported</th>
                    <th className={thClass}>Records</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {mismatches.quantityDiffers.map((pair) => (
                    <tr key={`${pair.export.id}-${pair.import.id}`} className="bg-surface-raised">
                      <td className={tdClass}>
                        {pair.export.itemName} ({pair.export.itemCode})
                      </td>
                      <td className={tdClass}>{pair.export.sourceStoreName}</td>
                      <td className={tdClass}>{pair.export.destinationStoreName}</td>
                      <td className={tdClass}>
                        {formatQty(pair.export.quantity)} {pair.export.unit}
                      </td>
                      <td className={tdClass}>
                        {formatQty(pair.import.quantity)} {pair.import.unit}
                      </td>
                      <td className={tdClass}>
                        {pair.export.number} / {pair.import.number}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <details className="rounded-lg border border-line bg-surface-raised p-4">
          <summary className="cursor-pointer text-sm font-medium text-content-muted">Matched transfers ({mismatches.matched?.length || 0})</summary>
          <div className="mt-4">
            <MovementTable
              rows={(mismatches.matched || []).map((pair) => pair.export)}
              extraHeader="Import"
              renderExtra={(row) => {
                const pair = mismatches.matched.find((entry) => entry.export.id === row.id);
                return pair ? `${pair.import.number} · ${formatQty(pair.import.quantity)}` : "—";
              }}
            />
          </div>
        </details>
      </>
    ) : null}
  </div>
);
