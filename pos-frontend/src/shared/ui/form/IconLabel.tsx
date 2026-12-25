import type { ReactElement, ReactNode } from "react";

interface IconLabelProps {
  icon: ReactNode;
  children: ReactNode;
}

/** A label with an icon, for the `inputField` look. */
export const IconLabel = ({ icon, children }: IconLabelProps): ReactElement => (
  <>
    <span className="inline mr-2 text-base">{icon}</span>
    {children}
  </>
);
