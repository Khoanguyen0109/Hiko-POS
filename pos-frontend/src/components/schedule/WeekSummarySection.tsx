import type { ReactElement } from "react";
import type { WeeklyScheduleEntry } from "@/types/schedule";

interface WeekSummarySectionProps {
  schedules: WeeklyScheduleEntry[];
}

/** Totals of the week's schedule, shown to a member who cannot manage the store. */
export const WeekSummarySection = ({ schedules }: WeekSummarySectionProps): ReactElement => {
  const assignedCount = schedules.filter((s) => s.assignedMembers && s.assignedMembers.length > 0).length;
  const emptyCount = schedules.filter((s) => !s.assignedMembers || s.assignedMembers.length === 0).length;
  const totalMembers = new Set(
    schedules
      .flatMap((s) => s.assignedMembers || [])
      .map((am) => {
        const memberId = am?.member;
        return typeof memberId === "string" ? memberId : memberId?._id;
      })
  ).size;

  return (
    <div className="bg-surface-raised rounded-lg p-6 border border-line">
      <h4 className="text-content text-lg font-semibold mb-4">Week Summary</h4>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-surface-input rounded-lg p-4">
          <div className="text-content-muted text-xs mb-1">Total Shifts</div>
          <div className="text-content text-2xl font-bold">{schedules.length}</div>
        </div>
        <div className="bg-surface-input rounded-lg p-4">
          <div className="text-content-muted text-xs mb-1">Assigned</div>
          <div className="text-accent text-2xl font-bold">{assignedCount}</div>
        </div>
        <div className="bg-surface-input rounded-lg p-4">
          <div className="text-content-muted text-xs mb-1">Empty</div>
          <div className="text-brand text-2xl font-bold">{emptyCount}</div>
        </div>
        <div className="bg-surface-input rounded-lg p-4">
          <div className="text-content-muted text-xs mb-1">Total Members</div>
          <div className="text-content text-2xl font-bold">{totalMembers}</div>
        </div>
      </div>
    </div>
  );
};
