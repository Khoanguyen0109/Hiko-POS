import type { ReactElement } from "react";
import { MdStore, MdStorefront } from "react-icons/md";
import { VENDOR } from "@/constants/order";
import type { Vendor } from "@/types/order";
import { ActionButton } from "./ActionButton";
import type { ActionColor } from "./ActionButton";

const VENDORS: { value: Vendor; name: string; color: ActionColor; Icon: typeof MdStore }[] = [
  { value: VENDOR.NONE, name: "Direct", color: "blue", Icon: MdStore },
  { value: VENDOR.SHOPEE, name: "Shopee", color: "orange", Icon: MdStorefront },
  { value: VENDOR.GRAB, name: "Grab", color: "blue", Icon: MdStore },
  { value: VENDOR.BE_FOOD, name: "BeFood", color: "purple", Icon: MdStore },
  { value: VENDOR.XANH_SM, name: "XanhSM", color: "teal", Icon: MdStore },
];

interface VendorPickerProps {
  vendor: Vendor;
  /** Missing on old orders. */
  savedVendor: Vendor | undefined;
  disabled: boolean;
  onChange: (vendor: Vendor) => void;
  onSave: () => void;
}

export const VendorPicker = ({ vendor, savedVendor, disabled, onChange, onSave }: VendorPickerProps): ReactElement => (
  <div className="flex flex-col gap-2">
    <label className="text-content-muted text-xs font-medium">Order Source / Vendor</label>
    <div className="flex flex-wrap gap-2">
      {VENDORS.map(({ value, name, color, Icon }) => (
        <ActionButton
          key={value}
          color={color}
          isActive={vendor === value}
          disabled={disabled}
          onClick={() => onChange(value)}
        >
          <Icon size={14} />
          {name}
        </ActionButton>
      ))}
      {vendor !== savedVendor && (
        <ActionButton color="brand" isActive disabled={disabled} onClick={onSave}>
          Update Vendor
        </ActionButton>
      )}
    </div>
  </div>
);
