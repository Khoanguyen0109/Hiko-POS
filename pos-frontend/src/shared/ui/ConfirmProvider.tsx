import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { MdWarning } from "react-icons/md";
import { ConfirmContext } from "@/shared/hooks/useConfirm";
import type { Confirm, ConfirmOptions } from "@/shared/hooks/useConfirm";
import { cn } from "@/shared/lib/cn";
import { BottomSheet } from "./BottomSheet";
import { Button } from "./Button";

/** The second tap of a double tap on the trigger lands on the backdrop of the new dialog. */
const BACKDROP_DELAY_MS = 300;

interface ConfirmRequest {
  id: number;
  options: ConfirmOptions;
}

interface ConfirmProviderProps {
  children: ReactNode;
}

/** Holds the one confirmation dialog of the app; open it with `useConfirm`. */
export const ConfirmProvider = ({ children }: ConfirmProviderProps): ReactElement => {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const [isBackdropActive, setIsBackdropActive] = useState(false);
  const lastIdRef = useRef(0);
  const resolveRef = useRef<((confirmed: boolean) => void) | null>(null);
  const returnFocusRef = useRef<Element | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const options = request?.options;
  const isOpen = request !== null;
  const isDanger = options?.tone === "danger";

  const confirm = useCallback<Confirm>(
    (nextOptions) =>
      new Promise((resolve) => {
        if (resolveRef.current) {
          resolveRef.current(false);
        } else {
          returnFocusRef.current = document.activeElement;
        }
        resolveRef.current = resolve;
        lastIdRef.current += 1;
        setRequest({ id: lastIdRef.current, options: nextOptions });
        setIsBackdropActive(false);
      }),
    []
  );

  const settle = useCallback((confirmed: boolean) => {
    resolveRef.current?.(confirmed);
    resolveRef.current = null;
    setRequest(null);
    if (returnFocusRef.current instanceof HTMLElement) {
      returnFocusRef.current.focus({ preventScroll: true });
    }
    returnFocusRef.current = null;
  }, []);

  const selectExtra = (choice: ConfirmOptions["extraChoice"]): void => {
    settle(false);
    choice?.onSelect();
  };

  useEffect(() => {
    if (!request) return undefined;
    const timer = setTimeout(() => setIsBackdropActive(true), BACKDROP_DELAY_MS);
    return () => clearTimeout(timer);
  }, [request]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const cancel = (): void => settle(false);
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        // A sheet below may also close on Escape.
        event.stopPropagation();
        cancel();
        return;
      }
      if (event.key !== "Tab") return;

      const buttons = Array.from(containerRef.current?.querySelectorAll("button") ?? []);
      const current = buttons.findIndex((button) => button === document.activeElement);
      const isLeaving = event.shiftKey ? current <= 0 : current === -1 || current === buttons.length - 1;
      if (isLeaving) {
        event.preventDefault();
        buttons.at(event.shiftKey ? -1 : 0)?.focus();
      }
    };

    // Capture on window, to run before the listeners of the page below.
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("popstate", cancel);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("popstate", cancel);
    };
  }, [isOpen, settle]);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request && options ? (
        <div ref={containerRef}>
          <BottomSheet
            // A new sheet for every request, so that `autoFocus` applies to each.
            key={request.id}
            isOpen
            closeOnBackdrop={isBackdropActive}
            onClose={() => settle(false)}
            size="sm"
            bodyClassName="p-6"
            // Above every sheet and modal (up to 1080), below the notifications (1400).
            zIndexClass="z-[1100]"
            title={
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-full",
                    isDanger ? "bg-red-900/20" : "bg-surface-input"
                  )}
                >
                  <MdWarning size={20} className={isDanger ? "text-red-400" : "text-content-muted"} />
                </div>
                <h2 className="text-xl font-semibold text-content">{options.title}</h2>
              </div>
            }
            footer={
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <Button
                    variant="secondary"
                    onClick={() => settle(false)}
                    className="flex-1"
                    autoFocus={isDanger}
                  >
                    {options.cancelText ?? "Cancel"}
                  </Button>
                  <Button
                    variant={isDanger ? "danger" : "primary"}
                    onClick={() => settle(true)}
                    className="flex-1"
                    autoFocus={!isDanger}
                  >
                    {options.confirmText ?? "Confirm"}
                  </Button>
                </div>
                {options.extraChoice && (
                  <Button variant="secondary" onClick={() => selectExtra(options.extraChoice)}>
                    {options.extraChoice.text}
                  </Button>
                )}
              </div>
            }
          >
            <p className="whitespace-pre-line text-sm leading-relaxed text-content-muted">
              {options.message}
            </p>
          </BottomSheet>
        </div>
      ) : null}
    </ConfirmContext.Provider>
  );
};
