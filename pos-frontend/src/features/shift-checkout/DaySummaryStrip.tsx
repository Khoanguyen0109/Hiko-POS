import type { ReactElement } from "react";
import { formatVND } from "@/shared/lib/money";
import type { DaySummary } from "./useShiftCheckoutData";

interface DaySummaryStripProps {
  summary: DaySummary;
}

/** The checkout count, total bill and balanced/mismatch counts of the day overview tab. */
export const DaySummaryStrip = ({ summary }: DaySummaryStripProps): ReactElement => {
  const items = [
    { label: "Checkouts", value: summary.count },
    { label: "Total bill", value: formatVND(summary.totalBill), accent: "text-brand" },
    { label: "Balanced", value: summary.balanced, accent: "text-green-400" },
    { label: "Mismatch", value: summary.mismatch, accent: "text-amber-400" },
  ];

  return (
    <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="rounded-xl border border-line bg-surface-input px-4 py-3">
          <p className="text-[10px] font-medium uppercase tracking-wide text-content-subtle">{item.label}</p>
          <p className={`mt-1 text-lg font-semibold ${item.accent ?? "text-content"}`}>{item.value}</p>
        </div>
      ))}
    </div>
  );
};
