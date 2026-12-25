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
