import { useDispatch, useSelector } from "react-redux";
import { MdStore, MdStorefront } from "react-icons/md";
import { setThirdPartyVendor } from "../../redux/slices/cartSlice";
import { useCreateOrderMutation, PLACE_ORDER_CACHE_KEY } from "../../redux/api/endpoints";
import { VENDOR } from "@/constants/order";

const VENDOR_OPTIONS = [
  {
    value: VENDOR.NONE,
    label: "None",
    icon: MdStore,
    activeClass: "bg-blue-600 text-white border-blue-400 shadow-lg",
    hoverClass: "hover:border-blue-500",
  },
  {
    value: VENDOR.GRAB,
    label: "Grab",
    icon: MdStore,
    activeClass: "bg-blue-600 text-white border-blue-400 shadow-lg",
    hoverClass: "hover:border-blue-500",
  },
  {
    value: VENDOR.SHOPEE,
    label: "Shopee",
    icon: MdStorefront,
    activeClass: "bg-orange-600 text-white border-orange-400 shadow-lg",
    hoverClass: "hover:border-orange-500",
  },
  {
    value: VENDOR.BE_FOOD,
    label: "BeFood",
    icon: MdStore,
    activeClass: "bg-purple-600 text-white border-purple-400 shadow-lg",
    hoverClass: "hover:border-purple-500",
  },
  {
    value: VENDOR.XANH_SM,
    label: "XanhSM",
    icon: MdStore,
    activeClass: "bg-teal-600 text-white border-teal-400 shadow-lg",
    hoverClass: "hover:border-teal-500",
  },
];

const OrderTypePicker = () => {
  const dispatch = useDispatch();
  const selectedVendor = useSelector((state) => state.cart.thirdPartyVendor);
  const [, { isLoading: loading }] = useCreateOrderMutation({
    fixedCacheKey: PLACE_ORDER_CACHE_KEY,
  });

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium text-content-muted">Order type</label>
      <div className="flex flex-wrap gap-1.5">
        {VENDOR_OPTIONS.map((option) => {
          const Icon = option.icon;
          const isActive = selectedVendor === option.value;

          return (
            <button
              key={option.value}
              type="button"
              disabled={loading}
              onClick={() => dispatch(setThirdPartyVendor(option.value))}
              className={`flex min-h-[28px] items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-all ${
                isActive
                  ? option.activeClass
                  : `border-line bg-surface-input text-content ${option.hoverClass}`
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              <Icon size={12} />
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default OrderTypePicker;
