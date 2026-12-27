import { z } from "zod";
import { getWeekInfo, toCalendarDay } from "@/shared/lib/date";
import type { PlannedShift } from "@/types/schedule";

/** An empty selection is allowed: it removes everyone from the shift. */
export const memberAssignmentSchema = z.object({ memberIds: z.array(z.string()) });

export type MemberAssignmentFormValues = z.output<typeof memberAssignmentSchema>;

export const toFormValues = (schedule: PlannedShift | null | undefined): MemberAssignmentFormValues => ({
  memberIds: (schedule?.assignedMembers ?? []).map(({ member }) => (typeof member === "string" ? member : member._id)),
});

/** Whether both lists have the same members, in any order. */
export const hasSameMembers = (first: string[], second: string[]): boolean =>
  first.length === second.length && [...first].sort().join() === [...second].sort().join();

export interface NewSchedulePayload extends MemberAssignmentFormValues {
  date: string;
  shiftTemplateId: string;
  year: number;
  weekNumber: number;
}

/** The body that creates a shift that is not saved yet. */
export const toNewSchedule = (
  { memberIds }: MemberAssignmentFormValues,
  schedule: PlannedShift,
  shiftTemplateId: string
): NewSchedulePayload => {
  const date = toCalendarDay(schedule.date);
  const weekInfo = getWeekInfo(date);
  return {
    date,
    shiftTemplateId,
    memberIds,
    year: schedule.year || weekInfo.year,
    weekNumber: schedule.weekNumber || weekInfo.week,
  };
};
