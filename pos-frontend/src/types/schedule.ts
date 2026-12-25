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
