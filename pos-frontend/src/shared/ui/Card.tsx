import type { ComponentPropsWithoutRef, ReactElement } from "react";

const VARIANT_CLASSES = {
  default: "card-default",
  elevated: "card-elevated",
  outlined: "card-outlined",
};

const PADDING_CLASSES = {
  none: "p-0",
  sm: "p-3",
  md: "p-4",
  lg: "p-6",
};

interface CardProps extends ComponentPropsWithoutRef<"div"> {
  variant?: keyof typeof VARIANT_CLASSES;
  padding?: keyof typeof PADDING_CLASSES;
  /** Enables the hover effect. */
  hover?: boolean;
  /** Shows the pointer cursor. */
  clickable?: boolean;
}

export const Card = ({
  children,
  variant = "default",
  padding = "md",
  hover = false,
  clickable = false,
  className = "",
  ...props
}: CardProps): ReactElement => {
  const cardClasses = [
    "card-base",
    VARIANT_CLASSES[variant],
    PADDING_CLASSES[padding],
    hover && "card-hover",
    clickable && "cursor-pointer",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={cardClasses} {...props}>
      {children}
    </div>
  );
};
