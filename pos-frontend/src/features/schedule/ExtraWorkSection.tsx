import type { ChangeEvent, ReactElement } from "react";
import { MdAccessTime, MdDelete, MdFilterList } from "react-icons/md";
import Autocomplete from "@/components/shared/Autocomplete";
import EmptyState from "@/components/shared/EmptyState";
import HeaderActionButton from "@/components/shared/HeaderActionButton";
import LoadingState from "@/components/shared/LoadingState";
import ExtraWorkEntryCard from "./extrawork/ExtraWorkEntryCard";
import { EXTRA_WORK_TYPE } from "@/constants/schedule";
import type { ExtraWorkType } from "@/constants/schedule";
import { formatInstant } from "@/shared/lib/date";
import { filterMemberOption, renderMemberOption } from "@/features/schedule/memberAutocompleteUtils";
import type { ExtraWorkEntry } from "@/types/schedule";
import type { Store } from "@/types/store";
import type { ExtraWorkFilters, MemberOption } from "./useWeeklyScheduleData";

const WORK_TYPE_COLORS: Record<ExtraWorkType, string> = {
  [EXTRA_WORK_TYPE.OVERTIME]: "bg-orange-900/20 text-orange-400 border-orange-700",
  [EXTRA_WORK_TYPE.EXTRA_SHIFT]: "bg-blue-900/20 text-blue-400 border-blue-700",
  [EXTRA_WORK_TYPE.EMERGENCY]: "bg-red-900/20 text-red-400 border-red-700",
  [EXTRA_WORK_TYPE.TRAINING]: "bg-green-900/20 text-green-400 border-green-700",
  [EXTRA_WORK_TYPE.EVENT]: "bg-purple-900/20 text-purple-400 border-purple-700",
  [EXTRA_WORK_TYPE.OTHER]: "bg-gray-900/20 text-gray-400 border-gray-700",
};

const getWorkTypeColor = (workType: string): string => WORK_TYPE_COLORS[workType as ExtraWorkType] || WORK_TYPE_COLORS[EXTRA_WORK_TYPE.OTHER];

interface ExtraWorkSectionProps {
  isOrgAdmin: boolean;
  allStores: Store[];
  filters: ExtraWorkFilters;
  memberOptions: MemberOption[];
  onFilterChange: (name: keyof ExtraWorkFilters, value: string) => void;
  onClearFilters: () => void;
  entries: ExtraWorkEntry[];
  loading: boolean;
  totalHours: number;
  totalPayment: number;
  onLogNew: () => void;
  onDelete: (entry: ExtraWorkEntry) => void;
}

/** Logged extra work: filters, totals, and the entries as cards on mobile or a table on desktop. */
export const ExtraWorkSection = ({
  isOrgAdmin,
  allStores,
  filters,
  memberOptions,
  onFilterChange,
  onClearFilters,
  entries,
  loading,
  totalHours,
  totalPayment,
  onLogNew,
  onDelete,
}: ExtraWorkSectionProps): ReactElement => (
  <div className="bg-surface-raised rounded-lg border border-line overflow-hidden">
    <div className="p-4 sm:p-6 border-b border-line">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <h4 className="text-content text-lg font-semibold flex items-center gap-2">
            <MdAccessTime className="text-brand" size={20} />
            Extra Work Entries
          </h4>
          <p className="text-content-muted text-sm mt-1">{isOrgAdmin ? "Logged extra work hours from every store" : "Logged extra work hours for this store"}</p>
        </div>
        <HeaderActionButton variant="primary" icon={<MdAccessTime size={16} />} onClick={onLogNew} className="w-full sm:w-auto">
          Log New Entry
        </HeaderActionButton>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {isOrgAdmin ? (
          <div>
            <label className="block text-xs text-content-muted mb-2">Filter by Store</label>
            <select
              value={filters.storeId}
              onChange={(e: ChangeEvent<HTMLSelectElement>) => onFilterChange("storeId", e.target.value)}
              className="w-full px-3 py-2 bg-surface-input border border-line-strong rounded-lg text-content text-sm focus:outline-none focus:border-accent"
            >
              <option value="">All Stores</option>
              {allStores
                .filter((store) => store.isActive !== false)
                .map((store) => (
                  <option key={store._id} value={store._id}>
                    {store.name}
                  </option>
                ))}
            </select>
          </div>
        ) : null}
        <div>
          <label className="block text-xs text-content-muted mb-2">Filter by Member</label>
          <Autocomplete
            name="memberId"
            value={filters.memberId}
            onChange={(e: ChangeEvent<HTMLInputElement>) => onFilterChange("memberId", e.target.value)}
            options={memberOptions}
            placeholder="All members — search to filter..."
            filterOption={filterMemberOption}
            renderOption={renderMemberOption}
            noOptionsText="No members found"
          />
        </div>
        <div>
          <label className="block text-xs text-content-muted mb-2">Start Date</label>
          <input
            type="date"
            value={filters.startDate}
            onChange={(e: ChangeEvent<HTMLInputElement>) => onFilterChange("startDate", e.target.value)}
            className="w-full px-3 py-2 bg-surface-input border border-line-strong rounded-lg text-content text-sm focus:outline-none focus:border-accent"
          />
        </div>
        <div>
          <label className="block text-xs text-content-muted mb-2">End Date</label>
          <input
            type="date"
            value={filters.endDate}
            onChange={(e: ChangeEvent<HTMLInputElement>) => onFilterChange("endDate", e.target.value)}
            className="w-full px-3 py-2 bg-surface-input border border-line-strong rounded-lg text-content text-sm focus:outline-none focus:border-accent"
          />
        </div>
        <div className="flex items-end">
          <button
            onClick={onClearFilters}
            className="w-full px-4 py-2 bg-line-strong hover:bg-[#4a4a4a] text-content rounded-lg text-sm transition-colors flex items-center justify-center gap-2"
          >
            <MdFilterList size={16} /> Clear Filters
          </button>
        </div>
      </div>

      {entries.length > 0 && (
        <div className="grid grid-cols-3 gap-4 mt-4">
          <div className="bg-surface-input rounded-lg p-3">
            <div className="text-content-muted text-xs mb-1">Total Entries</div>
            <div className="text-content text-xl font-bold">{entries.length}</div>
          </div>
          <div className="bg-surface-input rounded-lg p-3">
            <div className="text-content-muted text-xs mb-1">Total Hours</div>
            <div className={`text-xl font-bold ${totalHours < 0 ? "text-red-400" : "text-accent"}`}>{totalHours.toFixed(2)}h</div>
          </div>
          <div className="bg-surface-input rounded-lg p-3">
            <div className="text-content-muted text-xs mb-1">Total Payment</div>
            <div className={`text-xl font-bold ${totalPayment < 0 ? "text-red-400" : "text-brand"}`}>${totalPayment.toFixed(2)}</div>
          </div>
        </div>
      )}
    </div>

    <div className="overflow-x-auto">
      {loading ? (
        <LoadingState />
      ) : entries.length === 0 ? (
        <EmptyState icon={MdAccessTime} message="No extra work entries found." />
      ) : (
        <>
          <div className="flex flex-col gap-2 p-3 md:hidden">
            {entries.map((entry) => (
              <ExtraWorkEntryCard key={entry._id} entry={entry} onDelete={() => onDelete(entry)} />
            ))}
          </div>
          <table className="hidden w-full md:table">
            <thead>
              <tr className="border-b border-line bg-surface-input">
                <th className="px-4 py-3 text-left text-content-muted text-xs font-medium">Date</th>
                <th className="px-4 py-3 text-left text-content-muted text-xs font-medium">Store</th>
                <th className="px-4 py-3 text-left text-content-muted text-xs font-medium">Member</th>
                <th className="px-4 py-3 text-left text-content-muted text-xs font-medium">Duration</th>
                <th className="px-4 py-3 text-left text-content-muted text-xs font-medium">Type</th>
                <th className="px-4 py-3 text-left text-content-muted text-xs font-medium">Payment</th>
                <th className="px-4 py-3 text-left text-content-muted text-xs font-medium">Description</th>
                <th className="px-4 py-3 text-center text-content-muted text-xs font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const storeName = typeof entry.store === "object" ? entry.store?.name : undefined;
                const memberName = typeof entry.member === "object" ? entry.member?.name : undefined;
                return (
                  <tr key={entry._id} className="border-b border-line hover:bg-surface-input transition-colors">
                    <td className="px-4 py-3 text-content text-sm">{formatInstant(entry.date, "monthDay")}</td>
                    <td className="px-4 py-3 text-content text-sm">{storeName || "—"}</td>
                    <td className="px-4 py-3 text-content text-sm">{memberName || "Unknown"}</td>
                    <td className={`px-4 py-3 text-sm font-medium ${entry.durationHours < 0 ? "text-red-400" : "text-accent"}`}>{entry.durationHours.toFixed(2)}h</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-1 rounded text-xs font-medium border ${getWorkTypeColor(entry.workType)}`}>{entry.workType.replace("_", " ")}</span>
                    </td>
                    <td className={`px-4 py-3 text-sm font-medium ${entry.paymentAmount < 0 ? "text-red-400" : "text-brand"}`}>${entry.paymentAmount.toFixed(2)}</td>
                    <td className="px-4 py-3 text-content-muted text-sm max-w-xs truncate">{entry.description || "-"}</td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => onDelete(entry)} className="p-2 rounded-lg text-red-400 hover:bg-red-900/20 transition-colors" title="Delete entry">
                        <MdDelete size={18} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
    </div>
  </div>
);
