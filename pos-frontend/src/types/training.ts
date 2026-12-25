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
