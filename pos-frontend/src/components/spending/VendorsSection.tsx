import type { ReactElement } from "react";
import { MdDelete, MdEdit, MdVisibility } from "react-icons/md";
import type { SpendingVendor } from "@/types/spending";

interface VendorsSectionProps {
  vendors: SpendingVendor[];
  onEdit: (vendor: SpendingVendor) => void;
  onView: (vendor: SpendingVendor) => void;
  onDelete: (id: string) => void;
}

/** The "Vendors" tab of the spending manager. */
export const VendorsSection = ({ vendors, onEdit, onView, onDelete }: VendorsSectionProps): ReactElement => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
    {vendors.map((vendor) => (
      <div key={vendor._id} className="bg-surface-input rounded-lg p-6 border border-line">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-content font-semibold text-lg">{vendor.name}</h3>
          <div className="flex items-center gap-2">
            <button onClick={() => onView(vendor)} className="text-content-muted hover:text-brand transition-colors">
              <MdVisibility />
            </button>
            <button onClick={() => onEdit(vendor)} className="text-content-muted hover:text-brand transition-colors">
              <MdEdit />
            </button>
            <button onClick={() => onDelete(vendor._id)} className="text-content-muted hover:text-red-500 transition-colors">
              <MdDelete />
            </button>
          </div>
        </div>

        {vendor.phone && (
          <p className="text-content-muted text-sm mb-2">
            <strong>Phone:</strong> {vendor.phone}
          </p>
        )}

        <div className="mt-4 flex items-center justify-end">
          <span className={`px-2 py-1 rounded text-xs font-medium ${vendor.isActive ? "bg-green-500 text-white" : "bg-gray-500 text-white"}`}>
            {vendor.isActive ? "Active" : "Inactive"}
          </span>
        </div>
      </div>
    ))}
  </div>
);
