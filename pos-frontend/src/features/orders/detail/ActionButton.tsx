import type { ReactElement, ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

const COLOR_CLASSES = {
  blue: { active: "bg-blue-600 text-white border-blue-400", idle: "hover:border-blue-500" },
  orange: { active: "bg-orange-600 text-white border-orange-400", idle: "hover:border-orange-500" },
  purple: { active: "bg-purple-600 text-white border-purple-400", idle: "hover:border-purple-500" },
  teal: { active: "bg-teal-600 text-white border-teal-400", idle: "hover:border-teal-500" },
  green: { active: "bg-green-600 text-white border-green-400", idle: "hover:border-green-500" },
  red: { active: "bg-red-600 text-white border-red-400", idle: "hover:border-red-500" },
  brand: { active: "bg-brand text-content hover:bg-brand-hover border-brand", idle: "hover:border-brand" },
};

export type ActionColor = keyof typeof COLOR_CLASSES;

interface ActionButtonProps {
  color: ActionColor;
  /** Fills the button, for the value that the order has now. */
  isActive?: boolean;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}

/** Small button for one value or action of the order. */
export const ActionButton = ({ color, isActive = false, disabled, onClick, children }: ActionButtonProps): ReactElement => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={cn(
      "px-3 py-2 rounded-md font-medium transition-all text-xs flex items-center gap-1.5",
      isActive ? "border-2 shadow-lg" : "bg-surface-input text-content border border-line",
      isActive ? COLOR_CLASSES[color].active : COLOR_CLASSES[color].idle
    )}
  >
    {children}
  </button>
);
