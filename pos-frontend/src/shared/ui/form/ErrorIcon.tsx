import type { ReactElement } from "react";

interface ErrorIconProps {
  /** `errorIcon` of the look; not every look has one. */
  icon?: string;
}

export const ErrorIcon = ({ icon }: ErrorIconProps): ReactElement | null =>
  icon ? (
    <span aria-hidden="true" className="mr-1">
      {icon}
    </span>
  ) : null;
