import type { User } from "./user";

/** Points given to a member, as returned by `GET /api/ticket`. */
export interface Ticket {
  _id: string;
  /** Null when the account was deleted. */
  member: Pick<User, "_id" | "name"> | null;
  title: string;
  score: number;
  note?: string;
}
