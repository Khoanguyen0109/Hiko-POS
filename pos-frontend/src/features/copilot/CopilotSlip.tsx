import type { ReactElement } from "react";
import type { AssistantSlip } from "@/types/assistant";

interface CopilotSlipProps {
  slip: AssistantSlip;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const CopilotSlip = ({ slip, busy, onConfirm, onCancel }: CopilotSlipProps): ReactElement => (
  <div className="rounded-lg border border-line bg-surface-input p-3">
    <p className="text-sm font-semibold text-content">{slip.title}</p>
    <dl className="mt-2 flex flex-col gap-1">
      {slip.rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-3 text-sm">
          <dt className="text-content-muted">{label}</dt>
          <dd className="text-right text-content">{value}</dd>
        </div>
      ))}
    </dl>
    {slip.blocked ? <p className="mt-2 text-xs text-content-muted">{slip.blocked}</p> : null}
    <div className="mt-3 flex gap-2">
      <button
        type="button"
        disabled={Boolean(slip.blocked) || busy}
        onClick={onConfirm}
        className="min-h-[48px] flex-1 rounded-lg bg-brand px-3 text-sm font-semibold text-content disabled:cursor-not-allowed disabled:opacity-50"
      >
        {slip.confirm}
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="min-h-[48px] rounded-lg border border-line px-3 text-sm font-semibold text-content hover:bg-line"
      >
        Cancel
      </button>
    </div>
  </div>
);
