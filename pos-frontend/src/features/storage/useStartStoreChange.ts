import { useEffect } from "react";

/**
 * Calls `onChange` when a form starts with, or moves to, a store other than the active one. The
 * stores to choose from can load after the sheet was opened. Until then the form offers the items
 * of the active store, so a choice made there can belong to the wrong store. `startStoreId` is ""
 * without a choice, and for a record that stays in its store. Keep `onChange` stable.
 */
export const useStartStoreChange = (
  startStoreId: string,
  activeStoreId: string | undefined,
  onChange: (storeId: string) => void
): void => {
  useEffect(() => {
    if (startStoreId && startStoreId !== activeStoreId) onChange(startStoreId);
  }, [startStoreId, activeStoreId, onChange]);
};
