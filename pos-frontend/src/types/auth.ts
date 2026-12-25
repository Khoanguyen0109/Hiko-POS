import type { SessionStore } from "./store";
import type { SessionUser, UserRole } from "./user";

export interface LoginCredentials {
  phone: string;
  password: string;
}

export interface RegisterPayload extends LoginCredentials {
  name: string;
  /** Optional; the form sends "" when it is left blank. */
  email?: string;
  role: UserRole;
}

/** Returned by login. */
export interface LoginSession {
  accessToken: string;
  user: SessionUser;
  stores: SessionStore[];
}

/** Returned by `GET /api/user`. */
export interface CurrentSession extends SessionUser {
  stores: SessionStore[];
}
