/** A shift that can be planned in the schedule. Times are "HH:mm", in Vietnam time. */
export interface ShiftTemplate {
  _id: string;
  name: string;
  /** Upper case; the backend converts it. */
  shortName: string;
  startTime: string;
  endTime: string;
  /** Hex color, such as "#FF6B6B". */
  color: string;
  description?: string;
  isActive: boolean;
}

/** A shift on a day, as far as the member assignment needs it. Without `_id` it is not saved yet. */
export interface PlannedShift {
  _id?: string;
  /** A moment from the API, or a Vietnam day for a shift that is not saved yet. */
  date: string;
  assignedMembers?: Array<{ member: string | { _id: string }; status?: string }>;
  /** ISO year and week. */
  year?: number;
  weekNumber?: number;
}

/** A shift in another store at the same time, from `POST /api/schedule/check-conflicts`. */
export interface ShiftConflict {
  memberId: string;
  conflictStore: string;
  conflictShift: string;
  conflictTime: string;
}

/** One shift counted into a monthly salary, from `GET /api/salary/:year/:month`. */
export interface SalaryShift {
  date: string;
  shiftName: string;
  storeName?: string;
  color: string;
  startTime: string;
  endTime: string;
  hours: number;
}

/** One approved or pending extra work entry counted into a monthly salary. */
export interface SalaryExtraWork {
  date: string;
  storeName?: string;
  workType: string;
  durationHours: number;
  hourlyRate?: number;
  paymentAmount?: number;
  isApproved: boolean;
  isPaid: boolean;
  description?: string;
}

/** Totals for a member's monthly salary, at one store or across every assigned store. */
export interface SalarySummary {
  totalShifts: number;
  totalHours: number;
  regularHours?: number;
  extraWorkHours?: number;
  hourlyRate: number;
  totalSalary: number;
  regularSalary?: number;
  extraWorkPayment?: number;
  totalTickets?: number;
  totalTicketScore?: number;
}

/** A store's own totals within a monthly salary. */
export interface SalaryByStore {
  store: { id: string; name: string };
  summary: SalarySummary;
}

/** A member's monthly salary across every assigned store, from `GET /api/salary/:year/:month`. */
export interface MonthlySalary {
  summary: SalarySummary;
  period: { monthName: string };
  stores?: SalaryByStore[];
  shifts?: SalaryShift[];
  extraWork?: SalaryExtraWork[];
}

/** A store or shift template as a plain id, or populated by the endpoint. */
export type ScheduleRef<T> = string | (T & { _id: string });

/** A planned shift, as `GET /api/schedule/all-members-week/:year/:week` populates it. */
export interface WeeklyScheduleEntry {
  _id: string;
  store: ScheduleRef<{ name?: string; code?: string }>;
  date: string;
  shiftTemplate: ScheduleRef<{ name?: string; shortName?: string; startTime?: string; endTime?: string }>;
  assignedMembers?: Array<{ member: ScheduleRef<{ name?: string }>; status?: string }>;
  year?: number;
  weekNumber?: number;
}

/** A logged extra work entry, from `GET /api/extra-work`. */
export interface ExtraWorkEntry {
  _id: string;
  date: string;
  store?: { _id?: string; name?: string } | string | null;
  member?: { _id?: string; name?: string } | string | null;
  workType: string;
  durationHours: number;
  paymentAmount: number;
  hourlyRate?: number;
  description?: string;
  isApproved?: boolean;
  isPaid?: boolean;
}
