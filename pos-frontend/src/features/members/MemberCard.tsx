import type { ReactElement } from "react";
import { FaEnvelope, FaPhone } from "react-icons/fa";
import { MdAttachMoney, MdDelete, MdEdit, MdStore, MdToggleOff, MdToggleOn } from "react-icons/md";
import { STORE_ROLE } from "@/constants/roles";
import type { StoreRole } from "@/constants/roles";
import { formatInstant } from "@/shared/lib/date";
import type { Member } from "@/types/member";

const getRoleColor = (role: string | undefined): string => {
  switch (role?.toLowerCase()) {
    case "admin":
      return "bg-red-900/20 text-red-400 border-red-700";
    case "store manager":
      return "bg-purple-900/20 text-purple-400 border-purple-700";
    case "manager":
      return "bg-blue-900/20 text-blue-400 border-blue-700";
    case "staff":
      return "bg-green-900/20 text-green-400 border-green-700";
    case "user":
      return "bg-yellow-900/20 text-yellow-400 border-yellow-700";
    default:
      return "bg-gray-900/20 text-gray-400 border-gray-700";
  }
};

const getRoleIcon = (role: string | undefined): string => {
  switch (role?.toLowerCase()) {
    case "admin":
      return "👑";
    case "store manager":
      return "🏪";
    case "manager":
      return "👔";
    case "staff":
      return "👷";
    case "user":
      return "👤";
    default:
      return "👤";
  }
};

const getStoreRoleColor = (role: StoreRole): string => {
  switch (role) {
    case STORE_ROLE.OWNER:
      return "text-yellow-400";
    case STORE_ROLE.MANAGER:
      return "text-blue-400";
    default:
      return "text-gray-400";
  }
};

export interface MemberCardProps {
  member: Member;
  onEdit: (member: Member) => void;
  onDelete: (member: Member) => void;
  onToggleActive: (member: Member) => void;
  onManageStores: (member: Member) => void;
  toggleLoading: boolean;
}

/** One member in the members grid: role, contact details, salary and assigned stores. */
export const MemberCard = ({
  member,
  onEdit,
  onDelete,
  onToggleActive,
  onManageStores,
  toggleLoading,
}: MemberCardProps): ReactElement => {
  const isActive = member.isActive !== false;
  const assignedStores = (member.assignedStores || []).filter((s) => s.isActive);

  return (
    <div
      className={`bg-surface-raised rounded-lg p-6 border transition-all duration-200 ${
        isActive ? "border-line hover:border-brand-30" : "border-red-900/50 opacity-75"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div
          className={`w-12 h-12 rounded-full flex items-center justify-center ${
            isActive ? "bg-brand" : "bg-gray-600"
          }`}
        >
          <span className="text-content font-bold text-lg">{member.name?.charAt(0).toUpperCase()}</span>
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
              isActive ? "bg-surface-input text-green-400" : "bg-surface-input text-gray-500"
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
            <div
              className={`px-2 py-1 rounded text-xs font-medium ${
                isActive
                  ? "bg-green-900/30 text-green-400 border border-green-700"
                  : "bg-red-900/30 text-red-400 border border-red-700"
              }`}
            >
              {isActive ? "Active" : "Inactive"}
            </div>
          </div>
          <div
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium border ${getRoleColor(member.role)}`}
          >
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
              {member.salary
                ? member.salary.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                : "0.00"}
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
                  <span className={`text-[10px] ${getStoreRoleColor(store.storeRole)}`}>{store.storeRole}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-[#666] text-xs italic">No stores assigned</p>
          )}
        </div>

        {/* Created Date */}
        <div className="pt-2">
          <p className="text-content-muted text-xs">Created: {formatInstant(member.createdAt, "monthDayYear")}</p>
        </div>
      </div>
    </div>
  );
};
