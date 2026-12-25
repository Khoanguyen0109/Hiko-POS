import type { ReactElement, ReactNode } from "react";
import { BottomSheet } from "./BottomSheet";
import { Button } from "./Button";
import type { ButtonProps } from "./Button";

interface ModalAction
  extends Pick<ButtonProps, "onClick" | "variant" | "size" | "loading" | "disabled" | "className"> {
  label: string;
}

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children?: ReactNode;
  size?: "sm" | "md";
  footerActions?: ModalAction[];
}

/** A `BottomSheet` with padding and an optional row of buttons. */
export const Modal = ({
  isOpen,
  onClose,
  title,
  children,
  size = "md",
  footerActions = [],
}: ModalProps): ReactElement => {
  const footer =
    footerActions.length > 0 ? (
      <div className="flex flex-wrap gap-3">
        {footerActions.map(({ label, variant = "secondary", className = "", ...action }, index) => (
          <Button key={index} variant={variant} className={`flex-1 ${className}`} {...action}>
            {label}
          </Button>
        ))}
      </div>
    ) : null;

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size={size}
      bodyClassName="p-6"
      footer={footer}
    >
      {children}
    </BottomSheet>
  );
};
