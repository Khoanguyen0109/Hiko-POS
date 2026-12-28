import type { ReactElement } from "react";

const SIZE_CLASSES = {
  sm: "loading-spinner-sm",
  md: "loading-spinner-md",
  lg: "loading-spinner-lg",
};

interface LoadingSpinnerProps {
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}

export const LoadingSpinner = ({ size = "md", className = "" }: LoadingSpinnerProps): ReactElement => (
  <div className={`loading-spinner ${SIZE_CLASSES[size]} ${className}`} />
);
