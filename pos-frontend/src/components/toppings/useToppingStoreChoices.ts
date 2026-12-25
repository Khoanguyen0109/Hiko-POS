import { useMemo } from "react";
import { useGetToppingStoreQuery, useGetToppingStoresQuery } from "@/redux/api/endpoints/catalogEndpoints";
import { useGetAllStoresQuery } from "@/redux/api/endpoints/peopleEndpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useAppSelector } from "@/redux/hooks";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import type { Store } from "@/types/store";
import type { ToppingStoreRow, ToppingStoreSettings } from "@/types/topping";
import type { ToppingStoreChoice } from "./toppingSchema";

interface ToppingStoreChoices {
  /** Empty until the saved settings are known: saving without them would remove them. */
  choices: ToppingStoreChoice[];
  isLoading: boolean;
  isFailed: boolean;
}

/** The stores whose settings the user can edit: every store for an admin, the active one for a manager. */
export const useToppingStoreChoices = (toppingId: string | undefined): ToppingStoreChoices => {
  const { isAdmin, canManageStore } = useAuthRole();
  const activeStore = useAppSelector((state) => state.store.activeStore);
  const isManager = canManageStore && !isAdmin;
  const storesQuery = useGetAllStoresQuery(undefined, { skip: !isAdmin });
  const rowsQuery = useGetToppingStoresQuery(toppingId, { skip: !toppingId || !isAdmin });
  const settingsQuery = useGetToppingStoreQuery(toppingId, { skip: !toppingId || !isManager });

  const storesResult: unknown = storesQuery.data;
  const rows = rowsQuery.data as ToppingStoreRow[] | undefined;
  const settings = settingsQuery.data as ToppingStoreSettings | undefined;
  const isKnown = isAdmin
    ? Boolean(storesResult) && (!toppingId || Boolean(rows))
    : !isManager || !toppingId || Boolean(settings);

  const choices = useMemo((): ToppingStoreChoice[] => {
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

  const isLoading = Boolean(storesQuery.isLoading || rowsQuery.isLoading || settingsQuery.isLoading);
  return { choices, isLoading, isFailed: !isKnown && !isLoading };
};
