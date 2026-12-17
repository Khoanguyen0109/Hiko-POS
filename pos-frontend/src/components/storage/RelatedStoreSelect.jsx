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
    <label className="block text-[#ababab] text-sm mb-2">
      <MdStore className="inline mr-1" size={16} />
      {label} <span className="text-red-500">*</span>
    </label>
    {variant === "radio" ? (
      <div className="space-y-2" role="radiogroup" aria-label={label}>
        {stores.length === 0 ? (
          <p className="text-sm text-[#ababab]">{placeholder}</p>
        ) : (
          stores.map((store) => {
            const selected = String(value) === String(store._id);
            return (
              <label
                key={store._id}
                className={`flex items-center gap-3 rounded-lg px-4 py-3 border cursor-pointer ${
                  selected ? "border-brand bg-[#262626]" : "border-[#343434] bg-[#1f1f1f]"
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
      <div className="rounded-lg p-3 px-4 bg-[#1f1f1f] border border-[#343434] focus-within:border-brand">
        <select
          name={name}
          value={value}
          onChange={onChange}
          required
          className="bg-transparent w-full text-white focus:outline-none"
        >
          <option value="" className="bg-[#1f1f1f]">{placeholder}</option>
          {stores.map((store) => (
            <option key={store._id} value={store._id} className="bg-[#1f1f1f]">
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
