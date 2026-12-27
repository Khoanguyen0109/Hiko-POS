import type { ReactElement } from "react";
import { MdAccessTime, MdCode, MdDelete, MdEdit, MdLocationOn, MdPhone, MdStore, MdToggleOff, MdToggleOn } from "react-icons/md";
import { formatInstant } from "@/shared/lib/date";
import type { Store } from "@/types/store";

const ownerName = (owner: Store["owner"]): string | undefined =>
  owner && typeof owner === "object" ? owner.name : undefined;

export interface StoreCardProps {
  store: Store;
  onEdit: (store: Store) => void;
  onDelete: (store: Store) => void;
  onToggleActive: (store: Store) => void;
  toggleLoading: boolean;
}

/** One store in the stores grid: code, contact details, hours and currency. */
export const StoreCard = ({ store, onEdit, onDelete, onToggleActive, toggleLoading }: StoreCardProps): ReactElement => {
  const isActive = store.isActive !== false;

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
          <MdStore size={24} className="text-content" />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onToggleActive(store)}
            disabled={toggleLoading}
            className={`p-2 rounded-lg hover:bg-line transition-colors ${
              isActive ? "bg-surface-input text-green-400" : "bg-surface-input text-gray-500"
            }`}
            title={isActive ? "Deactivate Store" : "Activate Store"}
          >
            {isActive ? <MdToggleOn size={16} /> : <MdToggleOff size={16} />}
          </button>
          <button
            onClick={() => onEdit(store)}
            className="p-2 bg-surface-input text-brand rounded-lg hover:bg-line transition-colors"
            title="Edit Store"
          >
            <MdEdit size={16} />
          </button>
          <button
            onClick={() => onDelete(store)}
            className="p-2 bg-surface-input text-red-400 rounded-lg hover:bg-line transition-colors"
            title="Delete Store"
          >
            <MdDelete size={16} />
          </button>
        </div>
      </div>

      {/* Store Info */}
      <div className="space-y-3">
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-content text-lg font-semibold">{store.name}</h3>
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium border bg-blue-900/20 text-blue-400 border-blue-700">
            <MdCode size={14} />
            <span>{store.code}</span>
          </div>
        </div>

        <div className="space-y-2">
          {store.address && (
            <div className="flex items-center gap-3 text-content-muted">
              <MdLocationOn size={14} />
              <span className="text-sm truncate">{store.address}</span>
            </div>
          )}
          {store.phone && (
            <div className="flex items-center gap-3 text-content-muted">
              <MdPhone size={14} />
              <span className="text-sm">{store.phone}</span>
            </div>
          )}
          {store.owner && (
            <div className="flex items-center gap-3 text-brand">
              <span className="text-sm font-medium">Owner: {ownerName(store.owner) || "N/A"}</span>
            </div>
          )}
          {(store.settings?.openTime || store.settings?.closeTime) && (
            <div className="flex items-center gap-3 text-content-muted">
              <MdAccessTime size={14} />
              <span className="text-sm">
                {store.settings.openTime || "--:--"} - {store.settings.closeTime || "--:--"}
              </span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-line flex items-center justify-between">
          <p className="text-content-muted text-xs">Created: {formatInstant(store.createdAt, "monthDayYear")}</p>
          {store.settings?.currency && (
            <span className="text-xs text-content-muted bg-surface-input px-2 py-0.5 rounded">
              {store.settings.currency}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
