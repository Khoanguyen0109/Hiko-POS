import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from "react";
import { LoadingSpinner } from "./LoadingSpinner";

const VARIANT_CLASSES = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  danger: "btn-danger",
  ghost: "btn-ghost",
  success: "btn-success",
};

const SIZE_CLASSES = {
  sm: "btn-sm",
  md: "btn-md",
  lg: "btn-lg",
};

export interface ButtonProps extends ComponentPropsWithoutRef<"button"> {
  variant?: keyof typeof VARIANT_CLASSES;
  size?: keyof typeof SIZE_CLASSES;
  /** Shows a spinner in place of the icon and disables the button. */
  loading?: boolean;
  icon?: ReactNode;
  iconPosition?: "left" | "right";
}

export const Button = ({
  variant = "primary",
  size = "md",
  children,
  loading = false,
  disabled = false,
  icon,
  iconPosition = "left",
  className = "",
  type = "button",
  ...props
}: ButtonProps): ReactElement => (
  <button
    type={type}
    className={`btn-base ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
    disabled={disabled || loading}
    {...props}
  >
    {loading && <LoadingSpinner size="sm" className="mr-2" />}

    {!loading && icon && iconPosition === "left" && (
      <span className="mr-2 flex items-center">{icon}</span>
    )}

    {children}

    {!loading && icon && iconPosition === "right" && (
      <span className="ml-2 flex items-center">{icon}</span>
    )}
  </button>
);
