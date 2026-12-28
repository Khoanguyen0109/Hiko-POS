import PropTypes from "prop-types";
import { STORAGE_RECORD_STATUS } from "@/constants/storage";

const RECORD_STATUS_STYLES = {
  [STORAGE_RECORD_STATUS.COMPLETED]: "bg-green-900/30 text-green-400 border border-green-800",
  [STORAGE_RECORD_STATUS.PENDING]: "bg-yellow-900/30 text-yellow-400 border border-yellow-800",
  [STORAGE_RECORD_STATUS.CANCELLED]: "bg-red-900/30 text-red-400 border border-red-800",
  active: "bg-green-900/30 text-green-400 border border-green-800",
  inactive: "bg-red-900/30 text-red-400 border border-red-800",
};

const RecordStatusBadge = ({ status, className = "" }) => (
  <span
    className={`rounded-full px-2 py-0.5 text-xs font-medium ${RECORD_STATUS_STYLES[status] || RECORD_STATUS_STYLES[STORAGE_RECORD_STATUS.CANCELLED]} ${className}`}
  >
    {status}
  </span>
);

RecordStatusBadge.propTypes = {
  status: PropTypes.string.isRequired,
  className: PropTypes.string,
};

export default RecordStatusBadge;
