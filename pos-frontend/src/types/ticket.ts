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

/** A ticket as listed for the signed-in member, from `GET /api/ticket/my-tickets`. */
export interface MyTicket {
  _id: string;
  title: string;
  score: number;
  note?: string;
  createdAt: string;
  store?: { name: string };
}

/** The signed-in member's own tickets for a month, from `GET /api/ticket/my-tickets`. */
export interface MyTicketsSummary {
  monthlyScore: number;
  monthlyCount: number;
  allTimeScore: number;
  allTimeCount: number;
  tickets: MyTicket[];
}
