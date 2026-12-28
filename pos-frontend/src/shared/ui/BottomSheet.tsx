import { useEffect, useId, useInsertionEffect, useRef } from "react";
import type { ReactElement, ReactNode } from "react";
import { motion } from "framer-motion";
import { MdClose } from "react-icons/md";

const MAX_WIDTH_CLASSES = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
  full: "max-w-[100vw]",
};

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** Also names the dialog for screen readers. */
  title?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: keyof typeof MAX_WIDTH_CLASSES;
  maxHeight?: string;
  showDragHandle?: boolean;
  showCloseButton?: boolean;
  closeOnBackdrop?: boolean;
  className?: string;
  bodyClassName?: string;
  headerClassName?: string;
  zIndexClass?: string;
}

export const BottomSheet = ({
  isOpen,
  onClose,
  title,
  children,
  footer,
  size = "lg",
  maxHeight = "90dvh",
  showDragHandle = true,
  showCloseButton = true,
  closeOnBackdrop = true,
  className = "",
  bodyClassName = "",
  headerClassName = "",
  zIndexClass = "z-50",
}: BottomSheetProps): ReactElement | null => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<Element | null>(null);

  // Runs before React applies `autoFocus`, so the opener still has the focus here.
  useInsertionEffect(() => {
    if (isOpen) openerRef.current = document.activeElement;
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return undefined;

    if (!dialog.contains(document.activeElement)) {
      dialog.focus({ preventScroll: true });
    }
    return () => {
      // StrictMode also runs this while the sheet stays open. And by the time the sheet is
      // gone, something else may have taken the focus on purpose.
      const isFocusLost = document.activeElement === null || document.activeElement === document.body;
      if (dialog.isConnected || !isFocusLost) return;
      if (openerRef.current instanceof HTMLElement) {
        openerRef.current.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className={`fixed inset-0 ${zIndexClass}`}>
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 bg-black/50"
        onClick={closeOnBackdrop ? onClose : undefined}
      />

      <motion.div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={`absolute inset-x-0 bottom-0 mx-auto flex w-full ${MAX_WIDTH_CLASSES[size]} flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-2xl focus:outline-none ${className}`}
        style={{
          maxHeight,
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
        onClick={(event) => event.stopPropagation()}
      >
        {showDragHandle || showCloseButton ? (
          <div className="relative flex shrink-0 justify-center px-3 pt-3 pb-1">
            {showDragHandle ? (
              <div className="h-1 w-10 rounded-full bg-[#555]" aria-hidden="true" />
            ) : null}
            {showCloseButton ? (
              <button
                type="button"
                onClick={onClose}
                className="absolute right-2 top-1.5 shrink-0 rounded-lg p-2 text-content-muted transition-colors hover:bg-surface-input hover:text-content"
                aria-label="Close"
              >
                <MdClose size={20} />
              </button>
            ) : null}
          </div>
        ) : null}

        {title ? (
          <div
            className={`flex shrink-0 items-center border-b border-line px-4 py-3 ${headerClassName}`}
          >
            <div id={titleId} className="min-w-0 flex-1 pr-2">
              {typeof title === "string" ? (
                <h2 className="truncate text-lg font-semibold text-content">{title}</h2>
              ) : (
                title
              )}
            </div>
          </div>
        ) : null}

        <div className={`min-h-0 flex-1 overflow-y-auto scrollbar-hide ${bodyClassName}`}>
          {children}
        </div>

        {footer ? (
          <div className="shrink-0 border-t border-line bg-surface px-4 py-3">
            {footer}
          </div>
        ) : null}
      </motion.div>
    </div>
  );
};
