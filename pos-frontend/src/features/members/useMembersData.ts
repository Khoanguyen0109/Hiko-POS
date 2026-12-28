import { useEffect, useMemo, useState } from "react";
import {
  useDeleteMemberMutation,
  useGetAllMembersQuery,
  useToggleMemberActiveStatusMutation,
} from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import { useEditedRecord } from "@/shared/hooks/useEditedRecord";
import { useNotify } from "@/shared/hooks/useNotify";
import type { Member } from "@/types/member";

export type StatusFilter = "all" | "active" | "inactive";

interface QueryError {
  data?: unknown;
}

export interface MembersData {
  isAdmin: boolean;
  isLoading: boolean;
  isFetching: boolean;
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  statusFilter: StatusFilter;
  setStatusFilter: (value: StatusFilter) => void;
  filteredMembers: Member[];
  showCreateModal: boolean;
  showEditModal: boolean;
  showDeleteModal: boolean;
  showStoreModal: boolean;
  selectedMember: Member | null;
  deleteLoading: boolean;
  toggleLoading: boolean;
  handleCreateMember: () => void;
  handleEditMember: (member: Member) => void;
  handleDeleteMember: (member: Member) => void;
  handleToggleActiveStatus: (member: Member) => Promise<void>;
  handleConfirmDelete: () => Promise<void>;
  handleManageStores: (member: Member) => void;
  handleModalClose: () => void;
  handleRefresh: () => void;
  closeDeleteModal: () => void;
}

/** State and requests behind the members page: the member list, its filters and its modals. */
export const useMembersData = (): MembersData => {
  const notify = useNotify();
  const { isAdmin } = useAuthRole();

  const {
    data: membersResult,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useGetAllMembersQuery(undefined, { skip: !isAdmin }) as {
    data?: unknown;
    isLoading: boolean;
    isFetching: boolean;
    error?: QueryError;
    refetch: () => void;
  };
  const members = unwrapList(membersResult) as Member[];
  const [deleteMember, { isLoading: deleteLoading }] = useDeleteMemberMutation();
  const [toggleActiveStatus, { isLoading: toggleLoading }] = useToggleMemberActiveStatusMutation();

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showStoreModal, setShowStoreModal] = useState(false);
  const [selectedMember, setSelectedMember] = useEditedRecord(members);

  useEffect(() => {
    document.title = "POS | Members";
  }, []);

  useEffect(() => {
    if (error) notify.error(error);
  }, [error, notify]);

  const filteredMembers = useMemo(() => {
    if (members.length === 0) return [];

    let filtered = members.filter(
      (member) =>
        member.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (member.email ?? "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        member.phone.includes(searchTerm) ||
        member.role.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (statusFilter === "active") {
      filtered = filtered.filter((member) => member.isActive !== false);
    } else if (statusFilter === "inactive") {
      filtered = filtered.filter((member) => member.isActive === false);
    }

    return filtered;
  }, [members, searchTerm, statusFilter]);

  const handleCreateMember = (): void => {
    setSelectedMember(null);
    setShowCreateModal(true);
  };

  const handleEditMember = (member: Member): void => {
    setSelectedMember(member);
    setShowEditModal(true);
  };

  const handleDeleteMember = (member: Member): void => {
    setSelectedMember(member);
    setShowDeleteModal(true);
  };

  const handleToggleActiveStatus = async (member: Member): Promise<void> => {
    try {
      await toggleActiveStatus(member._id).unwrap();
      const statusText = member.isActive === false ? "activated" : "deactivated";
      notify.success(`Member ${statusText} successfully!`);
    } catch (err) {
      notify.error(err, "Failed to toggle member status");
    }
  };

  const handleConfirmDelete = async (): Promise<void> => {
    if (!selectedMember) return;
    try {
      await deleteMember(selectedMember._id).unwrap();
      notify.success("Member deleted successfully!");
      setShowDeleteModal(false);
      setSelectedMember(null);
    } catch (err) {
      notify.error(err, "Failed to delete member");
    }
  };

  const handleManageStores = (member: Member): void => {
    setSelectedMember(member);
    setShowStoreModal(true);
  };

  const handleModalClose = (): void => {
    setShowCreateModal(false);
    setShowEditModal(false);
    setShowStoreModal(false);
    setSelectedMember(null);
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
  };
};
