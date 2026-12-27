import PropTypes from "prop-types";
import { MdDelete } from "react-icons/md";
import { EXTRA_WORK_TYPE } from "@/constants/schedule";
import { formatInstant } from "@/shared/lib/date";

const WORK_TYPE_COLORS = {
  [EXTRA_WORK_TYPE.OVERTIME]: "bg-orange-900/20 text-orange-400 border-orange-700",
  [EXTRA_WORK_TYPE.EXTRA_SHIFT]: "bg-blue-900/20 text-blue-400 border-blue-700",
  [EXTRA_WORK_TYPE.EMERGENCY]: "bg-red-900/20 text-red-400 border-red-700",
  [EXTRA_WORK_TYPE.TRAINING]: "bg-green-900/20 text-green-400 border-green-700",
  [EXTRA_WORK_TYPE.EVENT]: "bg-purple-900/20 text-purple-400 border-purple-700",
  [EXTRA_WORK_TYPE.OTHER]: "bg-gray-900/20 text-gray-400 border-gray-700",
};

const getWorkTypeColor = (workType) =>
  WORK_TYPE_COLORS[workType] || WORK_TYPE_COLORS[EXTRA_WORK_TYPE.OTHER];

const ExtraWorkEntryCard = ({ entry, onDelete }) => {
  const durationNegative = entry.durationHours < 0;
  const paymentNegative = entry.paymentAmount < 0;

  return (
    <div className="rounded-lg border border-line bg-surface-raised p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-content">
            {entry.member?.name || "Unknown"}
          </p>
          <p className="mt-0.5 text-xs text-content-muted">
            {formatInstant(entry.date, "monthDay")}
            {entry.store?.name ? ` · ${entry.store.name}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onDelete(entry._id)}
          className="shrink-0 rounded-lg p-2 text-red-400 transition-colors hover:bg-red-900/20"
          title="Delete entry"
        >
          <MdDelete size={18} />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-surface-input px-3 py-2">
          <p className="text-[10px] uppercase tracking-wide text-content-muted">Duration</p>
          <p
            className={`mt-0.5 text-base font-bold tabular-nums ${
              durationNegative ? "text-red-400" : "text-accent"
            }`}
          >
            {entry.durationHours.toFixed(2)}h
          </p>
        </div>
        <div className="rounded-lg bg-surface-input px-3 py-2">
          <p className="text-[10px] uppercase tracking-wide text-content-muted">Payment</p>
          <p
            className={`mt-0.5 text-base font-bold tabular-nums ${
              paymentNegative ? "text-red-400" : "text-brand"
            }`}
          >
            ${entry.paymentAmount.toFixed(2)}
          </p>
        </div>
      </div>

      {entry.workType ? (
        <div className="mt-3">
          <span
            className={`inline-flex rounded border px-2 py-0.5 text-xs font-medium ${getWorkTypeColor(entry.workType)}`}
          >
            {entry.workType.replace("_", " ")}
          </span>
        </div>
      ) : null}

      {entry.description ? (
        <p className="mt-3 line-clamp-2 text-xs text-content-muted">{entry.description}</p>
      ) : null}
    </div>
  );
};

ExtraWorkEntryCard.propTypes = {
  entry: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    date: PropTypes.string.isRequired,
    member: PropTypes.shape({ name: PropTypes.string }),
    store: PropTypes.shape({ name: PropTypes.string }),
    durationHours: PropTypes.number.isRequired,
    workType: PropTypes.string.isRequired,
    paymentAmount: PropTypes.number.isRequired,
    description: PropTypes.string,
  }).isRequired,
  onDelete: PropTypes.func.isRequired,
};

export default ExtraWorkEntryCard;
