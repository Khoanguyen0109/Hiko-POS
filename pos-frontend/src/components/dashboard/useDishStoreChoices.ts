import { useStoreChoices } from "@/components/shared/useStoreChoices";
import type { StoreChoices } from "@/components/shared/useStoreChoices";
import { useGetDishStoreQuery, useGetDishStoresQuery } from "@/redux/api/endpoints/catalogEndpoints";
import { useGetAllStoresQuery } from "@/redux/api/endpoints/peopleEndpoints";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import type { DishStoreRow, DishStoreSettings } from "@/types/dish";

/** The stores whose settings for a dish the user can edit. Without an id, for a new dish. */
export const useDishStoreChoices = (dishId: string | undefined): StoreChoices<DishStoreSettings> => {
  const { isAdmin, canManageStore } = useAuthRole();
  const storesQuery = useGetAllStoresQuery(undefined, { skip: !isAdmin });
  const rowsQuery = useGetDishStoresQuery(dishId, { skip: !dishId || !isAdmin });
  const settingsQuery = useGetDishStoreQuery(dishId, { skip: !dishId || isAdmin || !canManageStore });

  return useStoreChoices<DishStoreSettings>({
    isNew: !dishId,
    isLoading: Boolean(storesQuery.isLoading || rowsQuery.isLoading || settingsQuery.isLoading),
    storesResult: storesQuery.data,
    rows: rowsQuery.data as DishStoreRow[] | undefined,
    settings: settingsQuery.data as DishStoreSettings | undefined,
  });
};
