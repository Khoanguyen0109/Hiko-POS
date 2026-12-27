import type { ReactElement, ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

interface SummaryPanelProps {
  title: string;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** Card with a heading in the column next to the lines of the order. */
export const SummaryPanel = ({ title, icon, className, children }: SummaryPanelProps): ReactElement => (
  <div className={cn("bg-surface-raised rounded-lg p-6 border border-line", className)}>
    <h2 className={cn("text-content text-lg font-semibold mb-4", icon && "flex items-center gap-2")}>
      {icon}
      {title}
    </h2>
    {children}
  </div>
);
