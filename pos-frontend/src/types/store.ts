import type { StoreRole } from "../constants/roles";
import type { User } from "./user";

export type { StoreRole };

export interface StoreSettings {
  currency: string;
  timezone: string;
  openTime?: string;
  closeTime?: string;
}

export type StoreOwner = Pick<User, "_id" | "name" | "phone" | "email">;

/** Full store document. */
export interface Store {
  _id: string;
  name: string;
  code: string;
  address?: string;
  phone?: string;
  mapUrl: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  bankQrImage: string;
  isActive: boolean;
  /** An id after create and update; populated by the list and detail endpoints. */
  owner?: string | StoreOwner | null;
  settings: StoreSettings;
  createdAt: string;
  updatedAt: string;
}

/** Store as returned with the session by login and `GET /api/user`. */
export interface SessionStore {
  _id: string;
  name: string;
  code: string;
  address?: string;
  phone: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  bankQrImage: string;
  role: StoreRole;
  /** Read when `role` is missing. The session endpoints do not send it. */
  storeRole?: StoreRole;
}

/** Store membership with its user populated. */
export interface StoreMember {
  _id: string;
  store: string;
  /** `isActive` and `salary` are only selected by the member list endpoint. */
  user: Pick<User, "_id" | "name" | "phone" | "email" | "role"> &
    Partial<Pick<User, "isActive" | "salary">>;
  role: StoreRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
