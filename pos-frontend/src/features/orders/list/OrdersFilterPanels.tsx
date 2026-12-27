import { MdPayment, MdPerson, MdStore } from "react-icons/md";
import DateFilter from "@/components/shared/DateFilter";
import { PAYMENT_METHOD_LABEL, VENDOR, VENDOR_LABEL } from "@/constants/order";
import { toOptions } from "@/shared/lib/options";
import type { DateRange } from "./useOrdersListData";
import type { Member } from "@/types/member";

export interface OrdersFilterPanelsProps {
  showDateFilter: boolean;
  startDate: string;
  endDate: string;
  onDateChange: (range: DateRange) => void;
  showCreatedByFilter: boolean;
  createdBy: string;
  onCreatedByChange: (memberId: string) => void;
  activeMembers: Member[];
  members: Member[];
  showPaymentFilter: boolean;
  paymentMethod: string;
  onPaymentMethodChange: (method: string) => void;
  showVendorFilter: boolean;
  thirdPartyVendor: string;
  onVendorChange: (vendor: string) => void;
}

/** The four admin-only filter panels toggled open from the orders list header. */
const OrdersFilterPanels = ({
  showDateFilter,
  startDate,
  endDate,
  onDateChange,
  showCreatedByFilter,
  createdBy,
  onCreatedByChange,
  activeMembers,
  members,
  showPaymentFilter,
  paymentMethod,
  onPaymentMethodChange,
  showVendorFilter,
  thirdPartyVendor,
  onVendorChange,
}: OrdersFilterPanelsProps): JSX.Element => (
  <>
    {showDateFilter && (
      <div className="px-4 sm:px-10 py-4 border-b border-line bg-surface">
        <DateFilter onDateChange={onDateChange} initialStartDate={startDate} initialEndDate={endDate} />
      </div>
    )}

    {showCreatedByFilter && (
      <div className="px-4 sm:px-10 py-4 border-b border-line bg-surface">
        <div className="bg-surface-raised rounded-lg p-4 border border-line">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-content text-sm font-semibold flex items-center gap-2">
              <MdPerson size={16} />
              Filter by Created By
            </h3>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-content-muted text-xs font-medium mb-2">Select Staff Member</label>
              <select
                value={createdBy}
                onChange={(e) => onCreatedByChange(e.target.value)}
                className="w-full px-3 py-2 bg-surface-input border border-line rounded-lg text-content text-sm focus:outline-none focus:border-brand transition-colors"
              >
                <option value="all">All Staff Members</option>
                {activeMembers.map((member) => (
                  <option key={member._id} value={member._id}>
                    {member.name} ({member.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-line">
            <div className="flex items-center justify-between text-xs">
              <span className="text-content-muted">Selected:</span>
              <span className="text-content font-medium">
                {createdBy === "all" ? "All Staff Members" : members.find((m) => m._id === createdBy)?.name || "Unknown"}
              </span>
            </div>
          </div>
        </div>
      </div>
    )}

    {showPaymentFilter && (
      <div className="px-4 sm:px-10 py-4 border-b border-line bg-surface">
        <div className="bg-surface-raised rounded-lg p-4 border border-line">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-content text-sm font-semibold flex items-center gap-2">
              <MdPayment size={16} />
              Filter by Payment Method
            </h3>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-content-muted text-xs font-medium mb-2">Select Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => onPaymentMethodChange(e.target.value)}
                className="w-full px-3 py-2 bg-surface-input border border-line rounded-lg text-content text-sm focus:outline-none focus:border-brand transition-colors"
              >
                <option value="all">All Payment Methods</option>
                {toOptions(PAYMENT_METHOD_LABEL).map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-line">
            <div className="flex items-center justify-between text-xs">
              <span className="text-content-muted">Selected:</span>
              <span className="text-content font-medium">{paymentMethod === "all" ? "All Payment Methods" : paymentMethod}</span>
            </div>
          </div>
        </div>
      </div>
    )}

    {showVendorFilter && (
      <div className="px-4 sm:px-10 py-4 border-b border-line bg-surface">
        <div className="bg-surface-raised rounded-lg p-4 border border-line">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-content text-sm font-semibold flex items-center gap-2">
              <MdStore size={16} />
              Filter by Third Party Vendor
            </h3>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-content-muted text-xs font-medium mb-2">Select Vendor</label>
              <select
                value={thirdPartyVendor}
                onChange={(e) => onVendorChange(e.target.value)}
                className="w-full px-3 py-2 bg-surface-input border border-line rounded-lg text-content text-sm focus:outline-none focus:border-brand transition-colors"
              >
                <option value="all">All Vendors</option>
                <option value={VENDOR.NONE}>Direct Orders (No Vendor)</option>
                <option value={VENDOR.SHOPEE}>Shopee</option>
                <option value={VENDOR.GRAB}>Grab</option>
              </select>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-line">
            <div className="flex items-center justify-between text-xs">
              <span className="text-content-muted">Selected:</span>
              <span className="text-content font-medium">
                {thirdPartyVendor === "all" ? "All Vendors" : VENDOR_LABEL[thirdPartyVendor as keyof typeof VENDOR_LABEL]}
              </span>
            </div>
          </div>
        </div>
      </div>
    )}
  </>
);

export default OrdersFilterPanels;
