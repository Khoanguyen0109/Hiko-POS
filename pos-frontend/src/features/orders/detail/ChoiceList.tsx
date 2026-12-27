import type { ReactElement, ReactNode } from "react";
import { MdExpandLess, MdExpandMore } from "react-icons/md";

interface ChoiceListProps {
  icon: ReactNode;
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  disabled: boolean;
  /** Shown in place of the choices, while they load or when there are none. */
  message: string | null;
  children: ReactNode;
}

/** A header that opens a list of coupons or rewards. The border comes from the caller. */
export const ChoiceList = ({
  icon,
  title,
  isOpen,
  onToggle,
  disabled,
  message,
  children,
}: ChoiceListProps): ReactElement => {
  const Arrow = isOpen ? MdExpandLess : MdExpandMore;
  return (
    <>
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        className="w-full flex items-center justify-between p-3 hover:bg-surface-hover transition-colors rounded-lg focus:outline-none"
      >
        <div className="flex items-center space-x-2">
          {icon}
          <span className="text-content text-sm font-medium">{title}</span>
        </div>
        <Arrow size={20} className="text-content-muted" />
      </button>

      {isOpen && (
        <div className="border-t border-line p-3">
          {message ? (
            <div className="text-content-muted text-center py-3 text-sm">{message}</div>
          ) : (
            <div className="space-y-2">{children}</div>
          )}
        </div>
      )}
    </>
  );
};
