/** Keep in step with `pos-backend/models/extraWorkModel.ts`. */
export const EXTRA_WORK_TYPE = {
  OVERTIME: "overtime",
  EXTRA_SHIFT: "extra_shift",
  EMERGENCY: "emergency",
  TRAINING: "training",
  EVENT: "event",
  OTHER: "other",
} as const;

export type ExtraWorkType = (typeof EXTRA_WORK_TYPE)[keyof typeof EXTRA_WORK_TYPE];

export const EXTRA_WORK_TYPE_LABEL: Record<ExtraWorkType, string> = {
  [EXTRA_WORK_TYPE.OVERTIME]: "Overtime",
  [EXTRA_WORK_TYPE.EXTRA_SHIFT]: "Extra Shift",
  [EXTRA_WORK_TYPE.EMERGENCY]: "Emergency",
  [EXTRA_WORK_TYPE.TRAINING]: "Training",
  [EXTRA_WORK_TYPE.EVENT]: "Special Event",
  [EXTRA_WORK_TYPE.OTHER]: "Other",
};

/** Layout of the weekly schedule. Frontend only; the backend does not store it. */
export const SCHEDULE_VIEW_MODE = {
  COMPACT: "compact",
  FULL_WEEK: "fullWeek",
  CALENDAR: "calendar",
} as const;

export type ScheduleViewMode = (typeof SCHEDULE_VIEW_MODE)[keyof typeof SCHEDULE_VIEW_MODE];

export const SCHEDULE_VIEW_MODE_LABEL: Record<ScheduleViewMode, string> = {
  [SCHEDULE_VIEW_MODE.COMPACT]: "Compact",
  [SCHEDULE_VIEW_MODE.FULL_WEEK]: "Full week",
  [SCHEDULE_VIEW_MODE.CALENDAR]: "Calendar",
};
