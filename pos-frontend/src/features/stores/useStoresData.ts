import { useEffect, useMemo, useState } from "react";
import { useDeleteStoreMutation, useGetAllStoresQuery, useUpdateStoreMutation } from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import { useEditedRecord } from "@/shared/hooks/useEditedRecord";
import { useNotify } from "@/shared/hooks/useNotify";
import type { Store } from "@/types/store";

export type StatusFilter = "all" | "active" | "inactive";

interface QueryError {
  data?: unknown;
}

export interface StoresData {
  isAdmin: boolean;
  isLoading: boolean;
  isFetching: boolean;
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  statusFilter: StatusFilter;
  setStatusFilter: (value: StatusFilter) => void;
  filteredStores: Store[];
  showCreateModal: boolean;
  showEditModal: boolean;
  showDeleteModal: boolean;
  selectedStore: Store | null;
  deleteLoading: boolean;
  toggleLoading: boolean;
  handleCreateStore: () => void;
  handleEditStore: (store: Store) => void;
  handleDeleteStore: (store: Store) => void;
  handleToggleActive: (store: Store) => Promise<void>;
  handleConfirmDelete: () => Promise<void>;
  handleModalClose: () => void;
  handleRefresh: () => void;
  closeDeleteModal: () => void;
}

/** State and requests behind the stores page: the store list, its filters and its modals. */
export const useStoresData = (): StoresData => {
  const notify = useNotify();
  const { isAdmin } = useAuthRole();

  const {
    data: storesResult,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useGetAllStoresQuery(undefined, { skip: !isAdmin }) as {
    data?: unknown;
    isLoading: boolean;
    isFetching: boolean;
    error?: QueryError;
    refetch: () => void;
  };
  const allStores = unwrapList(storesResult) as Store[];
  const [deleteStore, { isLoading: deleteLoading }] = useDeleteStoreMutation();
  const [updateStore, { isLoading: updateLoading }] = useUpdateStoreMutation();

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedStore, setSelectedStore] = useEditedRecord(allStores);

  useEffect(() => {
    document.title = "POS | Stores";
  }, []);

  useEffect(() => {
    if (error) notify.error(error);
  }, [error, notify]);

  const filteredStores = useMemo(() => {
    if (allStores.length === 0) return [];

    let filtered = allStores.filter(
      (store) =>
        store.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        store.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (store.address || "").toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (statusFilter === "active") {
      filtered = filtered.filter((s) => s.isActive !== false);
    } else if (statusFilter === "inactive") {
      filtered = filtered.filter((s) => s.isActive === false);
    }

    return filtered;
  }, [allStores, searchTerm, statusFilter]);

  const handleCreateStore = (): void => {
    setSelectedStore(null);
    setShowCreateModal(true);
  };

  const handleEditStore = (store: Store): void => {
    setSelectedStore(store);
    setShowEditModal(true);
  };

  const handleDeleteStore = (store: Store): void => {
    setSelectedStore(store);
    setShowDeleteModal(true);
  };

  const handleToggleActive = async (store: Store): Promise<void> => {
    try {
      await updateStore({ id: store._id, isActive: !store.isActive }).unwrap();
      const statusText = store.isActive ? "deactivated" : "activated";
      notify.success(`Store ${statusText} successfully!`);
    } catch (err) {
      notify.error(err, "Failed to toggle store status");
    }
  };

  const handleConfirmDelete = async (): Promise<void> => {
    if (!selectedStore) return;
    try {
      await deleteStore(selectedStore._id).unwrap();
      notify.success("Store deleted successfully!");
      setShowDeleteModal(false);
      setSelectedStore(null);
    } catch (err) {
      notify.error(err, "Failed to delete store");
    }
  };

  const handleModalClose = (): void => {
    setShowCreateModal(false);
    setShowEditModal(false);
    setSelectedStore(null);
  };

  const handleRefresh = (): void => {
    refetch();
  };

  const closeDeleteModal = (): void => {
    setShowDeleteModal(false);
  };

  return {
    isAdmin,
    isLoading,
    isFetching,
    searchTerm,
    setSearchTerm,
    statusFilter,
    setStatusFilter,
    filteredStores,
    showCreateModal,
    showEditModal,
    showDeleteModal,
    selectedStore,
    deleteLoading,
    toggleLoading: updateLoading,
    handleCreateStore,
    handleEditStore,
    handleDeleteStore,
    handleToggleActive,
    handleConfirmDelete,
    handleModalClose,
    handleRefresh,
    closeDeleteModal,
  };
};
