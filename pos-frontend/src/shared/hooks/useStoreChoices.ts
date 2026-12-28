import { useMemo } from "react";
import { unwrapList } from "@/redux/api/queryResult";
import { useAppSelector } from "@/redux/hooks";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import type { Store } from "@/types/store";

/** A store whose settings for a dish or topping can be edited, with what is saved for it. */
export interface StoreChoice<Settings> {
  storeId: string;
  name: string;
  code: string;
  settings: Settings | null;
}

export interface StoreChoices<Settings> {
  /** Empty until the saved settings are known: saving without them would remove them. */
  choices: StoreChoice<Settings>[];
  isLoading: boolean;
  isFailed: boolean;
}

interface StoreChoicesInput<Settings> {
  /** True for a dish or topping that is not saved yet, which has no settings to wait for. */
  isNew: boolean;
  isLoading: boolean;
  /** For an admin: the result of the store list, and the settings of every store. */
  storesResult: unknown;
  rows: readonly (Settings & { storeId: string })[] | undefined;
  /** For a manager: the settings of the active store. */
  settings: Settings | undefined;
}

/** The stores whose settings the user can edit: every store for an admin, the active one for a manager. */
export const useStoreChoices = <Settings>({
  isNew,
  isLoading,
  storesResult,
  rows,
  settings,
}: StoreChoicesInput<Settings>): StoreChoices<Settings> => {
  const { isAdmin, canManageStore } = useAuthRole();
  const activeStore = useAppSelector((state) => state.store.activeStore);
  const isManager = canManageStore && !isAdmin;
  const isKnown = isAdmin
    ? Boolean(storesResult) && (isNew || Boolean(rows))
    : !isManager || isNew || Boolean(settings);

  const choices = useMemo((): StoreChoice<Settings>[] => {
    if (!isKnown) return [];
    if (isAdmin) {
      return (unwrapList(storesResult) as Store[])
        .filter(({ isActive }) => isActive !== false)
        .map(({ _id, name, code }) => ({
          storeId: _id,
          name,
          code,
          settings: rows?.find(({ storeId }) => storeId === _id) ?? null,
        }));
    }
    if (!isManager || !activeStore) return [];
    const { _id, name, code } = activeStore;
    return [{ storeId: _id, name, code, settings: settings ?? null }];
  }, [isKnown, isAdmin, isManager, storesResult, rows, settings, activeStore]);

  return { choices, isLoading, isFailed: !isKnown && !isLoading };
};

interface StoreSettingsToSave<Payload> {
  choices: readonly StoreChoice<unknown>[];
  isAdmin: boolean;
  toPayload: (storeId: string) => Payload;
  /** Saves every store at once; only an admin may do that. */
  saveAll: (overlays: ({ storeId: string } & Payload)[]) => Promise<unknown>;
  /** Saves the active store. */
  saveActive: (payload: Payload) => Promise<unknown>;
}

/** Saves the settings of the choices, or nothing when they are not known. */
export const saveStoreSettings = async <Payload extends object>({
  choices,
  isAdmin,
  toPayload,
  saveAll,
  saveActive,
}: StoreSettingsToSave<Payload>): Promise<void> => {
  if (choices.length === 0) return;
  if (isAdmin) {
    await saveAll(choices.map(({ storeId }) => ({ storeId, ...toPayload(storeId) })));
  } else {
    await saveActive(toPayload(choices[0].storeId));
  }
};
