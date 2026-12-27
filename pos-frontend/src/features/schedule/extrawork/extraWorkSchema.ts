import { z } from "zod";
import { isAdminRole } from "@/constants/roles";
import { EXTRA_WORK_TYPE } from "@/constants/schedule";
import type { ExtraWorkType } from "@/constants/schedule";
import { getVietnamToday, toCalendarDay } from "@/shared/lib/date";
import { hasMoreThanTwoDecimals, optionalNumber, requiredDate, requiredNumber, requiredText } from "@/shared/ui/form";
import type { Member } from "@/types/member";

const isPrecise = (value: number): boolean => !hasMoreThanTwoDecimals(value);

export const extraWorkSchema = z.object({
  memberId: requiredText("Select a member"),
  storeId: requiredText("Select a store"),
  /** A day in Vietnam. */
  date: requiredDate("Enter a date"),
  // Negative for a deduction.
  durationHours: requiredNumber("Enter a duration").pipe(
    z.number().refine(isPrecise, "Duration can have at most 2 decimals")
  ),
  workType: z.enum(EXTRA_WORK_TYPE),
  hourlyRate: optionalNumber().pipe(
    z
      .number()
      .min(0, "Hourly rate cannot be negative")
      .refine(isPrecise, "Hourly rate can have at most 2 decimals")
      .nullable()
  ),
  description: z.string(),
  notes: z.string(),
});

export type ExtraWorkFormInput = z.input<typeof extraWorkSchema>;
export type ExtraWorkFormValues = z.output<typeof extraWorkSchema>;

export interface ExtraWorkPayload extends Omit<ExtraWorkFormValues, "workType" | "hourlyRate"> {
  workType: ExtraWorkType;
  /** Without it, the backend takes the salary of the member. */
  hourlyRate?: number;
}

/** The rate to start from; empty for a member without a salary. */
export const toRate = (member: Member | undefined): string => (member?.salary ? String(member.salary) : "");

interface ExtraWorkStart {
  member?: Member;
  memberId?: string | null;
  storeId?: string;
  /** A moment or a day; today in Vietnam without it. */
  date?: string | null;
}

export const toFormValues = ({ member, memberId, storeId, date }: ExtraWorkStart): ExtraWorkFormInput => ({
  memberId: memberId ?? "",
  storeId: storeId ?? "",
  date: toCalendarDay(date) || getVietnamToday(),
  durationHours: "",
  workType: EXTRA_WORK_TYPE.OVERTIME,
  hourlyRate: toRate(member),
  description: "",
  notes: "",
});

export const toPayload = ({ hourlyRate, ...values }: ExtraWorkFormValues): ExtraWorkPayload => ({
  ...values,
  ...(hourlyRate === null ? {} : { hourlyRate }),
});

/** Whether extra work in this store can be logged for a member. */
export const canWorkIn = (member: Member, storeId: string): boolean => {
  if (member.isActive === false || isAdminRole(member.role)) return false;
  if (!storeId) return true;
  return Boolean(member.assignedStores?.some(({ _id, isActive }) => _id === storeId && isActive));
};
