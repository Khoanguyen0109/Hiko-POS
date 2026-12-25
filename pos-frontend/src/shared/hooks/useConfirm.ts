import { createContext, useContext } from "react";

export interface ConfirmOptions {
  title: string;
  /** Line breaks are shown. */
  message: string;
  confirmText?: string;
  cancelText?: string;
  tone?: "danger" | "default";
  /** A third button. The dialog closes, resolves to `false`, and then `onSelect` runs. */
  extraChoice?: { text: string; onSelect: () => void };
}

export type Confirm = (options: ConfirmOptions) => Promise<boolean>;

export const ConfirmContext = createContext<Confirm | null>(null);

/**
 * Asks the user to confirm, and resolves to `false` when the dialog is closed in any other way.
 * Call `event.stopPropagation()` and read the event before awaiting the answer.
 * The returned function never changes, so it is safe in dependency arrays.
 */
export const useConfirm = (): Confirm => {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm must be used inside ConfirmProvider");
  return confirm;
};
