import type { ReactElement } from "react";
import { MdCalendarToday } from "react-icons/md";

interface ShiftCheckoutDatePickerProps {
  value: string;
  onChange: (value: string) => void;
}

export const ShiftCheckoutDatePicker = ({ value, onChange }: ShiftCheckoutDatePickerProps): ReactElement => (
  <label className="flex items-center gap-2 rounded-lg border border-line bg-[#141414] px-3 py-2">
    <MdCalendarToday className="shrink-0 text-content-subtle" size={18} />
    <input
      type="date"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full bg-transparent text-sm text-content outline-none"
    />
  </label>
);
