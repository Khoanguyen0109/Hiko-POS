import type { ReactElement } from "react";
import { MdAdd, MdRefresh, MdSearch, MdStore } from "react-icons/md";
import FeaturePageHeader from "@/components/shared/FeaturePageHeader";
import FullScreenLoader from "@/components/shared/FullScreenLoader";
import HeaderActionButton from "@/components/shared/HeaderActionButton";
import { StoreCard } from "@/components/stores/StoreCard";
import StoreModal from "@/components/stores/StoreModal";
import { useStoresData } from "@/components/stores/useStoresData";
import type { StatusFilter } from "@/components/stores/useStoresData";
import { DeleteConfirmationModal } from "@/shared/ui/DeleteConfirmationModal";

const Stores = (): ReactElement => {
  const {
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
    toggleLoading,
    handleCreateStore,
    handleEditStore,
    handleDeleteStore,
    handleToggleActive,
    handleConfirmDelete,
    handleModalClose,
    handleRefresh,
    closeDeleteModal,
  } = useStoresData();

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#0f0f0f] flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-content text-xl font-semibold mb-4">Access Denied</h2>
          <p className="text-content-muted">You don&apos;t have permission to access this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f0f0f] overflow-x-hidden pb-20">
      <FeaturePageHeader
        title="Stores"
        actions={
          <>
            <HeaderActionButton variant="primary" icon={<MdAdd size={16} />} onClick={handleCreateStore}>
              Add Store
            </HeaderActionButton>
            <HeaderActionButton
              variant="secondary"
              icon={<MdRefresh size={16} className={isFetching ? "animate-spin" : ""} />}
              onClick={handleRefresh}
              disabled={isFetching}
            >
              Refresh
            </HeaderActionButton>
          </>
        }
      >
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-4">
          <div className="relative max-w-md flex-1">
            <MdSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-content-muted" size={20} />
            <input
              type="text"
              placeholder="Search stores by name, code, or address..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-lg border border-line bg-surface-input py-2 pl-10 pr-4 text-content placeholder-content-muted transition-colors focus:border-brand focus:outline-none"
            />
          </div>
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="min-w-[140px] cursor-pointer rounded-lg border border-line bg-surface-input px-4 py-2 text-content transition-colors focus:border-brand focus:outline-none"
            >
              <option value="all">All Stores</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>
        </div>
      </FeaturePageHeader>

      {/* Stores Grid */}
      <div className="px-4 sm:px-10 py-6">
        {isLoading ? (
          <FullScreenLoader />
        ) : filteredStores.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredStores.map((store) => (
              <StoreCard
                key={store._id}
                store={store}
                onEdit={handleEditStore}
                onDelete={handleDeleteStore}
                onToggleActive={handleToggleActive}
                toggleLoading={toggleLoading}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="w-16 h-16 bg-surface-input rounded-full flex items-center justify-center mb-4">
              <MdStore size={32} className="text-content-muted" />
            </div>
            <h3 className="text-content text-lg font-semibold mb-2">No Stores Found</h3>
            <p className="text-content-muted text-sm max-w-md">
              {searchTerm
                ? `No stores found matching "${searchTerm}". Try a different search term.`
                : "No stores have been created yet. Click 'Add Store' to create your first store."}
            </p>
            {!searchTerm && (
              <button
                onClick={handleCreateStore}
                className="mt-4 px-4 py-2 bg-brand text-content rounded-lg text-sm font-medium hover:bg-brand-hover transition-colors"
              >
                Add First Store
              </button>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      {showCreateModal && <StoreModal isOpen={showCreateModal} onClose={handleModalClose} mode="create" />}

      {showEditModal && selectedStore && (
        <StoreModal isOpen={showEditModal} onClose={handleModalClose} mode="edit" store={selectedStore} />
      )}

      {showDeleteModal && selectedStore && (
        <DeleteConfirmationModal
          isOpen={showDeleteModal}
          onClose={closeDeleteModal}
          onConfirm={handleConfirmDelete}
          title="Delete Store"
          message={`Are you sure you want to deactivate "${selectedStore.name}" (${selectedStore.code})? This will soft-delete the store.`}
          confirmText="Delete Store"
          loading={deleteLoading}
        />
      )}
    </div>
  );
};

export default Stores;
