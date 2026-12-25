import PropTypes from "prop-types";
import { MdStore } from "react-icons/md";

const RelatedStoreSelect = ({
  name,
  value,
  onChange,
  stores,
  label,
  placeholder = "Select store",
  variant = "select",
}) => (
  <div>
    <label className="block text-content-muted text-sm mb-2">
      <MdStore className="inline mr-1" size={16} />
      {label} <span className="text-red-500">*</span>
    </label>
    {variant === "radio" ? (
      <div className="space-y-2" role="radiogroup" aria-label={label}>
        {stores.length === 0 ? (
          <p className="text-sm text-content-muted">{placeholder}</p>
        ) : (
          stores.map((store) => {
            const selected = String(value) === String(store._id);
            return (
              <label
                key={store._id}
                className={`flex items-center gap-3 rounded-lg px-4 py-3 border cursor-pointer ${
                  selected ? "border-brand bg-surface-input" : "border-line bg-surface-raised"
                }`}
              >
                <input
                  type="radio"
                  name={name}
                  value={store._id}
                  checked={selected}
                  onChange={onChange}
                  required
                  className="h-4 w-4 accent-[var(--color-primary)]"
                />
                <span className="text-sm text-white">
                  {store.name}{store.code ? ` (${store.code})` : ""}
                </span>
              </label>
            );
          })
        )}
      </div>
    ) : (
      <div className="rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand">
        <select
          name={name}
          value={value}
          onChange={onChange}
          required
          className="bg-transparent w-full text-white focus:outline-none"
        >
          <option value="" className="bg-surface-raised">{placeholder}</option>
          {stores.map((store) => (
            <option key={store._id} value={store._id} className="bg-surface-raised">
              {store.name}{store.code ? ` (${store.code})` : ""}
            </option>
          ))}
        </select>
      </div>
    )}
  </div>
);

RelatedStoreSelect.propTypes = {
  name: PropTypes.string.isRequired,
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  stores: PropTypes.arrayOf(PropTypes.object).isRequired,
  label: PropTypes.string.isRequired,
  placeholder: PropTypes.string,
  variant: PropTypes.oneOf(["select", "radio"]),
};

export default RelatedStoreSelect;
