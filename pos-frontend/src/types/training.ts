/** Someone in the training of a store. */
export interface TrainingPerson {
  _id: string;
  name: string;
}

/** The part of `GET /api/training/members/:userId` that a manager can change. */
export interface TrainingAssignment {
  user: Pick<TrainingPerson, "_id">;
  /** `YYYY-MM-DD`, or null when the training has not started. */
  startDate?: string | null;
  buddies?: TrainingPerson[];
}

/** One row of `GET /api/training/team`. */
export interface TrainingTeamMember {
  user?: TrainingPerson;
  storeRole?: string;
}

/** Item or sub-item of a checklist. */
interface TrainingChecklistEntry {
  _id: string;
  title: string;
  detail?: string;
  sortOrder?: number;
}

export interface TrainingChecklistItem extends TrainingChecklistEntry {
  /** Only in the day plan; counts from 1. */
  dayNumber?: number | null;
  subItems?: TrainingChecklistEntry[];
}

export interface TrainingChecklist {
  items?: TrainingChecklistItem[];
}

/** `self` is the self-learning list, `day` the plan per day. */
export type TrainingChecklistType = "self" | "day";

/** `GET /api/training/checklists`: the lists of the active store. */
export type TrainingChecklists = Partial<Record<TrainingChecklistType, TrainingChecklist | null>>;
