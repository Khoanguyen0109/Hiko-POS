import type { ReactElement } from "react";
import { MdAdd, MdRefresh, MdSearch } from "react-icons/md";
import { FaUser } from "react-icons/fa";
import FeaturePageHeader from "@/components/shared/FeaturePageHeader";
import FullScreenLoader from "@/components/shared/FullScreenLoader";
import HeaderActionButton from "@/components/shared/HeaderActionButton";
import { MemberCard } from "@/components/members/MemberCard";
import MemberModal from "@/components/members/MemberModal";
import StoreAssignmentModal from "@/components/members/StoreAssignmentModal";
import { useMembersData } from "@/components/members/useMembersData";
import type { StatusFilter } from "@/components/members/useMembersData";
import { DeleteConfirmationModal } from "@/shared/ui/DeleteConfirmationModal";

const Members = (): ReactElement => {
  const {
    isAdmin,
    isLoading,
    isFetching,
    searchTerm,
    setSearchTerm,
    statusFilter,
    setStatusFilter,
    filteredMembers,
    showCreateModal,
    showEditModal,
    showDeleteModal,
    showStoreModal,
    selectedMember,
    deleteLoading,
    toggleLoading,
    handleCreateMember,
    handleEditMember,
    handleDeleteMember,
    handleToggleActiveStatus,
    handleConfirmDelete,
    handleManageStores,
    handleModalClose,
    handleRefresh,
    closeDeleteModal,
  } = useMembersData();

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
        title="Members"
        actions={
          <>
            <HeaderActionButton variant="primary" icon={<MdAdd size={16} />} onClick={handleCreateMember}>
              Add Member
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
              placeholder="Search members by name, email, phone, or role..."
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
              <option value="all">All Members</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>
        </div>
      </FeaturePageHeader>

      {/* Members Grid */}
      <div className="px-4 sm:px-10 py-6">
        {isLoading ? (
          <FullScreenLoader />
        ) : filteredMembers.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredMembers.map((member) => (
              <MemberCard
                key={member._id}
                member={member}
                onEdit={handleEditMember}
                onDelete={handleDeleteMember}
                onToggleActive={handleToggleActiveStatus}
                onManageStores={handleManageStores}
                toggleLoading={toggleLoading}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="w-16 h-16 bg-surface-input rounded-full flex items-center justify-center mb-4">
              <FaUser size={32} className="text-content-muted" />
            </div>
            <h3 className="text-content text-lg font-semibold mb-2">No Members Found</h3>
            <p className="text-content-muted text-sm max-w-md">
              {searchTerm
                ? `No members found matching "${searchTerm}". Try a different search term.`
                : "No members have been added yet. Click &apos;Add Member&apos; to create the first member account."}
            </p>
            {!searchTerm && (
              <button
                onClick={handleCreateMember}
                className="mt-4 px-4 py-2 bg-brand text-content rounded-lg text-sm font-medium hover:bg-brand-hover transition-colors"
              >
                Add First Member
              </button>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      {showCreateModal && <MemberModal isOpen={showCreateModal} onClose={handleModalClose} mode="create" />}

      {showEditModal && selectedMember && (
        <MemberModal isOpen={showEditModal} onClose={handleModalClose} mode="edit" member={selectedMember} />
      )}

      {showDeleteModal && selectedMember && (
        <DeleteConfirmationModal
          isOpen={showDeleteModal}
          onClose={closeDeleteModal}
          onConfirm={handleConfirmDelete}
          title="Delete Member"
          message={`Are you sure you want to delete "${selectedMember.name}"? This action cannot be undone.`}
          confirmText="Delete Member"
          loading={deleteLoading}
        />
      )}

      {showStoreModal && selectedMember && (
        <StoreAssignmentModal isOpen={showStoreModal} onClose={handleModalClose} member={selectedMember} />
      )}
    </div>
  );
};

export default Members;
