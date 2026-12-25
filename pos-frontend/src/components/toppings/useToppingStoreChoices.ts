import { useStoreChoices } from "@/components/shared/useStoreChoices";
import type { StoreChoices } from "@/components/shared/useStoreChoices";
import { useGetToppingStoreQuery, useGetToppingStoresQuery } from "@/redux/api/endpoints/catalogEndpoints";
import { useGetAllStoresQuery } from "@/redux/api/endpoints/peopleEndpoints";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import type { ToppingStoreRow, ToppingStoreSettings } from "@/types/topping";

/** The stores whose settings for a topping the user can edit. Without an id, for a new topping. */
export const useToppingStoreChoices = (toppingId: string | undefined): StoreChoices<ToppingStoreSettings> => {
  const { isAdmin, canManageStore } = useAuthRole();
  const storesQuery = useGetAllStoresQuery(undefined, { skip: !isAdmin });
  const rowsQuery = useGetToppingStoresQuery(toppingId, { skip: !toppingId || !isAdmin });
  const settingsQuery = useGetToppingStoreQuery(toppingId, { skip: !toppingId || isAdmin || !canManageStore });

  return useStoreChoices<ToppingStoreSettings>({
    isNew: !toppingId,
    isLoading: Boolean(storesQuery.isLoading || rowsQuery.isLoading || settingsQuery.isLoading),
    storesResult: storesQuery.data,
    rows: rowsQuery.data as ToppingStoreRow[] | undefined,
    settings: settingsQuery.data as ToppingStoreSettings | undefined,
  });
};
