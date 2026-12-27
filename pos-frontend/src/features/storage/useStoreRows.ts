import { useMemo } from "react";
import {
  useGetAllStoresQuery,
  useGetMyStoresQuery,
  useGetStorageItemStoresQuery,
} from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useAppSelector } from "@/redux/hooks";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import type { StorageItem, StorageItemCopy } from "@/types/storage";
import type { NamedRecord } from "./storageFormUtils";
import type { StoreRow } from "./storageItemSchema";

/** The stores that can have `item`, or a new item when it is null. Every store starts chosen for a new one. */
export const useStoreRows = (item: StorageItem | null, isOpen: boolean): { rows: StoreRow[]; isLoading: boolean } => {
  const { isAdmin } = useAuthRole();
  const activeStoreId = useAppSelector((state) => state.store.activeStore?._id);
  const isNew = item === null;
  const allStoresQuery = useGetAllStoresQuery(undefined, { skip: !isOpen || !isNew || !isAdmin });
  const myStoresQuery = useGetMyStoresQuery(undefined, { skip: !isOpen || !isNew || isAdmin });
  const copiesQuery = useGetStorageItemStoresQuery(item?.code, { skip: !isOpen || !item?.code });
  const storesQuery = isAdmin ? allStoresQuery : myStoresQuery;

  const rows = useMemo((): StoreRow[] => {
    if (!item) {
      const stores = unwrapList(storesQuery.data) as NamedRecord[];
      return stores
        .filter(({ isActive }) => isActive !== false)
        .map(({ _id, name, code = "" }) => ({ storeId: _id, name, code, isActive: true, itemId: null }));
    }
    // `data` would still hold the copies of the last item while those of this one load.
    const copies = (copiesQuery.currentData ?? []) as StorageItemCopy[];
    return copies.map(({ storeId, store, exists, isActive, itemId }) => ({
      storeId,
      name: store.name,
      code: store.code ?? "",
      // The row of this store stands for the edited item, also if another item has the same code.
      isActive: storeId === activeStoreId ? item.isActive : exists && isActive,
      itemId,
    }));
  }, [item, storesQuery.data, copiesQuery.currentData, activeStoreId]);

  const isLoading = item ? Boolean(copiesQuery.isFetching && !copiesQuery.currentData) : Boolean(storesQuery.isLoading);
  return { rows, isLoading };
};
