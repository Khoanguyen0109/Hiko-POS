import { useState, useEffect, useMemo } from "react";
import { MdAdd, MdEdit, MdDelete, MdSearch, MdRefresh, MdToggleOn, MdToggleOff, MdAttachMoney, MdStore } from "react-icons/md";
import { FaUser, FaEnvelope, FaPhone } from "react-icons/fa";
import PropTypes from "prop-types";
import {
  useGetAllMembersQuery,
  useDeleteMemberMutation,
  useToggleMemberActiveStatusMutation,
} from "../redux/api/endpoints";
import { unwrapList } from "../redux/api/queryResult";
import FullScreenLoader from "../components/shared/FullScreenLoader";
import FeaturePageHeader from "../components/shared/FeaturePageHeader";
import HeaderActionButton from "../components/shared/HeaderActionButton";
import MemberModal from "../components/members/MemberModal";
import { DeleteConfirmationModal } from "@/shared/ui/DeleteConfirmationModal";
import StoreAssignmentModal from "../components/members/StoreAssignmentModal";
import { STORE_ROLE } from "@/constants/roles";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import { formatInstant } from "@/shared/lib/date";
import { useEditedRecord } from "@/shared/hooks/useEditedRecord";
import { useNotify } from "@/shared/hooks/useNotify";

const Members = () => {
  const notify = useNotify();
  const { isAdmin } = useAuthRole();

  const {
    data: membersResult,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useGetAllMembersQuery(undefined, { skip: !isAdmin });
  const members = unwrapList(membersResult);
  const [deleteMember, { isLoading: deleteLoading }] = useDeleteMemberMutation();
  const [toggleActiveStatus, { isLoading: toggleLoading }] =
    useToggleMemberActiveStatusMutation();

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // all, active, inactive
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showStoreModal, setShowStoreModal] = useState(false);
  const [selectedMember, setSelectedMember] = useEditedRecord(members);

  useEffect(() => {
    document.title = "POS | Members";
  }, []);

  useEffect(() => {
    if (error) {
      notify.error(error);
    }
  }, [error, notify]);

  const filteredMembers = useMemo(() => {
    if (members.length === 0) return [];

    let filtered = members.filter(member =>
      member.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      member.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      member.phone.includes(searchTerm) ||
      member.role.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (statusFilter === "active") {
      filtered = filtered.filter(member => member.isActive !== false);
    } else if (statusFilter === "inactive") {
      filtered = filtered.filter(member => member.isActive === false);
    }

    return filtered;
  }, [members, searchTerm, statusFilter]);

  const handleCreateMember = () => {
    setSelectedMember(null);
    setShowCreateModal(true);
  };

  const handleEditMember = (member) => {
    setSelectedMember(member);
    setShowEditModal(true);
  };

  const handleDeleteMember = (member) => {
    setSelectedMember(member);
    setShowDeleteModal(true);
  };

  const handleToggleActiveStatus = async (member) => {
    try {
      await toggleActiveStatus(member._id).unwrap();
      const statusText = member.isActive === false ? "activated" : "deactivated";
      notify.success(`Member ${statusText} successfully!`);
    } catch (err) {
      notify.error(err, "Failed to toggle member status");
    }
  };

  const handleConfirmDelete = async () => {
    if (selectedMember) {
      try {
        await deleteMember(selectedMember._id).unwrap();
        notify.success("Member deleted successfully!");
        setShowDeleteModal(false);
        setSelectedMember(null);
      } catch (err) {
        notify.error(err, "Failed to delete member");
      }
    }
  };

  const handleManageStores = (member) => {
    setSelectedMember(member);
    setShowStoreModal(true);
  };

  const handleModalClose = () => {
    setShowCreateModal(false);
    setShowEditModal(false);
    setShowStoreModal(false);
    setSelectedMember(null);
  };

  const handleRefresh = () => {
    refetch();
  };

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
        subtitle={
          <span className="flex items-center gap-2">
            <span>{filteredMembers.length} members found</span>
            {isFetching ? <span className="text-brand">• Loading...</span> : null}
          </span>
        }
        actions={
          <>
            <HeaderActionButton
              variant="primary"
              icon={<MdAdd size={16} />}
              onClick={handleCreateMember}
            >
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
              onChange={(e) => setStatusFilter(e.target.value)}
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
      {showCreateModal && (
        <MemberModal
          isOpen={showCreateModal}
          onClose={handleModalClose}
          mode="create"
        />
      )}

      {showEditModal && selectedMember && (
        <MemberModal
          isOpen={showEditModal}
          onClose={handleModalClose}
          mode="edit"
          member={selectedMember}
        />
      )}

      {showDeleteModal && selectedMember && (
        <DeleteConfirmationModal
          isOpen={showDeleteModal}
          onClose={() => setShowDeleteModal(false)}
          onConfirm={handleConfirmDelete}
          title="Delete Member"
          message={`Are you sure you want to delete "${selectedMember.name}"? This action cannot be undone.`}
          confirmText="Delete Member"
          loading={deleteLoading}
        />
      )}

      {showStoreModal && selectedMember && (
        <StoreAssignmentModal
          isOpen={showStoreModal}
          onClose={handleModalClose}
          member={selectedMember}
        />
      )}
    </div>
  );
};

// Member Card Component
const MemberCard = ({ member, onEdit, onDelete, onToggleActive, onManageStores, toggleLoading }) => {
  const isActive = member.isActive !== false;
  const assignedStores = (member.assignedStores || []).filter(s => s.isActive);

  const getRoleColor = (role) => {
    switch (role?.toLowerCase()) {
      case 'admin':
        return 'bg-red-900/20 text-red-400 border-red-700';
      case 'store manager':
        return 'bg-purple-900/20 text-purple-400 border-purple-700';
      case 'manager':
        return 'bg-blue-900/20 text-blue-400 border-blue-700';
      case 'staff':
        return 'bg-green-900/20 text-green-400 border-green-700';
      case 'user':
        return 'bg-yellow-900/20 text-yellow-400 border-yellow-700';
      default:
        return 'bg-gray-900/20 text-gray-400 border-gray-700';
    }
  };

  const getRoleIcon = (role) => {
    switch (role?.toLowerCase()) {
      case 'admin':
        return '👑';
      case 'store manager':
        return '🏪';
      case 'manager':
        return '👔';
      case 'staff':
        return '👷';
      case 'user':
        return '👤';
      default:
        return '👤';
    }
  };

  const getStoreRoleColor = (role) => {
    switch (role) {
      case STORE_ROLE.OWNER: return 'text-yellow-400';
      case STORE_ROLE.MANAGER: return 'text-blue-400';
      default: return 'text-gray-400';
    }
  };

  return (
    <div className={`bg-surface-raised rounded-lg p-6 border transition-all duration-200 ${
      isActive 
        ? 'border-line hover:border-brand-30' 
        : 'border-red-900/50 opacity-75'
    }`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
          isActive ? 'bg-brand' : 'bg-gray-600'
        }`}>
          <span className="text-content font-bold text-lg">
            {member.name?.charAt(0).toUpperCase()}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onManageStores(member)}
            className="p-2 bg-surface-input text-purple-400 rounded-lg hover:bg-line transition-colors"
            title="Manage Store Access"
          >
            <MdStore size={16} />
          </button>
          <button
            onClick={() => onToggleActive(member)}
            disabled={toggleLoading}
            className={`p-2 rounded-lg hover:bg-line transition-colors ${
              isActive 
                ? 'bg-surface-input text-green-400' 
                : 'bg-surface-input text-gray-500'
            }`}
            title={isActive ? "Deactivate Member" : "Activate Member"}
          >
            {isActive ? <MdToggleOn size={16} /> : <MdToggleOff size={16} />}
          </button>
          <button
            onClick={() => onEdit(member)}
            className="p-2 bg-surface-input text-brand rounded-lg hover:bg-line transition-colors"
            title="Edit Member"
          >
            <MdEdit size={16} />
          </button>
          <button
            onClick={() => onDelete(member)}
            className="p-2 bg-surface-input text-red-400 rounded-lg hover:bg-line transition-colors"
            title="Delete Member"
          >
            <MdDelete size={16} />
          </button>
        </div>
      </div>

      {/* Member Info */}
      <div className="space-y-3">
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-content text-lg font-semibold">{member.name}</h3>
            <div className={`px-2 py-1 rounded text-xs font-medium ${
              isActive 
                ? 'bg-green-900/30 text-green-400 border border-green-700' 
                : 'bg-red-900/30 text-red-400 border border-red-700'
            }`}>
              {isActive ? 'Active' : 'Inactive'}
            </div>
          </div>
          <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium border ${getRoleColor(member.role)}`}>
            <span>{getRoleIcon(member.role)}</span>
            <span>{member.role}</span>
          </div>
        </div>

        <div className="space-y-2">
          {member.email ? (
            <div className="flex items-center gap-3 text-content-muted">
              <FaEnvelope size={14} />
              <span className="text-sm">{member.email}</span>
            </div>
          ) : null}
          <div className="flex items-center gap-3 text-content-muted">
            <FaPhone size={14} />
            <span className="text-sm">{member.phone}</span>
          </div>
          <div className="flex items-center gap-3 text-brand">
            <MdAttachMoney size={14} />
            <span className="text-sm font-medium">
              {member.salary ? `${member.salary.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '0.00'}
            </span>
          </div>
        </div>

        {/* Assigned Stores */}
        <div className="pt-3 border-t border-line">
          <div className="flex items-center justify-between mb-2">
            <p className="text-content-muted text-xs font-medium uppercase tracking-wider">
              Stores ({assignedStores.length})
            </p>
          </div>
          {assignedStores.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {assignedStores.map((store) => (
                <span
                  key={store._id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-input border border-line-strong text-xs"
                  title={`${store.name} (${store.storeRole})`}
                >
                  <MdStore size={10} className="text-purple-400" />
                  <span className="text-[#ccc] truncate max-w-[80px]">{store.name}</span>
                  <span className={`text-[10px] ${getStoreRoleColor(store.storeRole)}`}>
                    {store.storeRole}
                  </span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-[#666] text-xs italic">No stores assigned</p>
          )}
        </div>

        {/* Created Date */}
        <div className="pt-2">
          <p className="text-content-muted text-xs">
            Created: {formatInstant(member.createdAt, "monthDayYear")}
          </p>
        </div>
      </div>
    </div>
  );
};

MemberCard.propTypes = {
  member: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    email: PropTypes.string,
    phone: PropTypes.string.isRequired,
    role: PropTypes.string.isRequired,
    salary: PropTypes.number,
    isActive: PropTypes.bool,
    createdAt: PropTypes.string.isRequired,
    assignedStores: PropTypes.array,
  }).isRequired,
  onEdit: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  onToggleActive: PropTypes.func.isRequired,
  onManageStores: PropTypes.func.isRequired,
  toggleLoading: PropTypes.bool.isRequired
};

export default Members;
