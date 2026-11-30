import PropTypes from "prop-types";
import { MdStore } from "react-icons/md";

const StoreApplicabilitySelect = ({
  stores,
  selectedStoreIds,
  onToggle,
  onSelectAll,
  loading = false,
}) => {
  if (loading) {
    return <p className="text-xs text-[#ababab]">Loading stores...</p>;
  }

  if (!stores.length) {
    return <p className="text-xs text-[#ababab]">No active stores available.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[#ababab]">
          Item catalog is created separately in each store. Stock stays 0 until import.
        </p>
        <button
          type="button"
          onClick={onSelectAll}
          className="text-xs font-medium text-brand hover:text-brand-hover"
        >
          Select all
        </button>
      </div>
      <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
        {stores.map((store) => {
          const storeId = store._id;
          const isSelected = selectedStoreIds.includes(storeId);
          return (
            <label
              key={storeId}
              className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors ${
                isSelected
                  ? "border-brand/50 bg-brand/5"
                  : "border-[#343434] bg-[#1f1f1f] hover:bg-[#262626]"
              }`}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => onToggle(storeId)}
                className="h-4 w-4 rounded border-[#343434] bg-[#262626] text-brand focus:ring-brand"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-[#f5f5f5]">
                  {store.name}
                </span>
                {store.code ? (
                  <span className="text-xs text-[#ababab]">{store.code}</span>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
};

StoreApplicabilitySelect.propTypes = {
  stores: PropTypes.arrayOf(PropTypes.object).isRequired,
  selectedStoreIds: PropTypes.arrayOf(PropTypes.string).isRequired,
  onToggle: PropTypes.func.isRequired,
  onSelectAll: PropTypes.func.isRequired,
  loading: PropTypes.bool,
};

const StoreApplicabilitySection = (props) => (
  <div className="space-y-4">
    <h3 className="flex items-center gap-2 border-b border-[#343434] pb-2 text-lg font-medium text-[#f5f5f5]">
      <MdStore /> Apply to stores
    </h3>
    <StoreApplicabilitySelect {...props} />
  </div>
);

export default StoreApplicabilitySection;