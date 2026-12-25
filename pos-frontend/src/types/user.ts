/** Organisation-wide role. The backend lists these in `constants/user.ts`. */
export type UserRole = "Admin" | "Store manager" | "User";

/** User fields returned by login and by `GET /api/user`. */
export interface SessionUser {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  role: UserRole;
  isActive: boolean;
}

/** Full user document, without the password hash. */
export interface User extends SessionUser {
  salary: number;
  createdAt: string;
  updatedAt: string;
}
