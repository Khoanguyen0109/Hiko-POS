import type { ReactElement } from "react";
import type { IconType } from "react-icons";
import { FaCheckDouble, FaClock, FaExclamationTriangle, FaTimes } from "react-icons/fa";
import { ORDER_STATUS } from "@/constants/order";

interface StatusStyle {
  color: "success" | "info" | "warning" | "error";
  icon: IconType;
  text: string;
}

type BadgeType = "order" | "payment" | "promotion";

const STATUS_STYLES: Record<BadgeType, Partial<Record<string, StatusStyle>>> = {
  order: {
    [ORDER_STATUS.READY]: { color: "success", icon: FaCheckDouble, text: "Ready to serve" },
    [ORDER_STATUS.COMPLETED]: { color: "success", icon: FaCheckDouble, text: "Order completed" },
    [ORDER_STATUS.PROGRESS]: { color: "info", icon: FaClock, text: "Preparing your order" },
    [ORDER_STATUS.PENDING]: { color: "warning", icon: FaClock, text: "Order received" },
    [ORDER_STATUS.CANCELLED]: { color: "error", icon: FaTimes, text: "Order cancelled" },
  },
  payment: {
    paid: { color: "success", icon: FaCheckDouble, text: "Paid" },
    pending: { color: "warning", icon: FaClock, text: "Payment pending" },
    failed: { color: "error", icon: FaTimes, text: "Payment failed" },
    refunded: { color: "info", icon: FaExclamationTriangle, text: "Refunded" },
  },
  promotion: {
    active: { color: "success", icon: FaCheckDouble, text: "Active" },
    inactive: { color: "error", icon: FaTimes, text: "Inactive" },
    expired: { color: "warning", icon: FaExclamationTriangle, text: "Expired" },
    scheduled: { color: "info", icon: FaClock, text: "Scheduled" },
  },
};

const SIZE_CLASSES = {
  sm: "badge-sm text-xs",
  md: "badge-md text-sm",
  lg: "px-3 py-2 text-base",
};

const ICON_SIZES = { sm: 10, md: 12, lg: 16 };

interface StatusBadgeProps {
  status?: string | null;
  type?: BadgeType;
  size?: keyof typeof SIZE_CLASSES;
  showIcon?: boolean;
  showText?: boolean;
  /** Replaces the text of the status. */
  customText?: string;
  className?: string;
}

export const StatusBadge = ({
  status,
  type = "order",
  size = "md",
  showIcon = true,
  showText = true,
  customText,
  className = "",
}: StatusBadgeProps): ReactElement => {
  const style: StatusStyle = STATUS_STYLES[type][status?.toLowerCase() ?? ""] ?? {
    color: "warning",
    icon: FaExclamationTriangle,
    text: status || "Unknown",
  };
  const Icon = style.icon;

  return (
    <span className={`badge badge-${style.color} ${SIZE_CLASSES[size]} ${className}`}>
      {showIcon && <Icon size={ICON_SIZES[size]} className={showText ? "mr-1" : ""} />}
      {showText && (customText || style.text)}
    </span>
  );
};
