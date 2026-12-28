/** Organisation-wide role. Keep in step with `pos-backend/constants/user.ts`. */
export const USER_ROLE = {
  ADMIN: "Admin",
  STORE_MANAGER: "Store manager",
  USER: "User",
} as const;

export type UserRole = (typeof USER_ROLE)[keyof typeof USER_ROLE];

export const USER_ROLE_LABEL: Record<UserRole, string> = {
  [USER_ROLE.ADMIN]: "Admin",
  [USER_ROLE.STORE_MANAGER]: "Store manager",
  [USER_ROLE.USER]: "User",
};

/** Role within one store. Keep in step with `pos-backend/models/storeUserModel.ts`. */
export const STORE_ROLE = {
  OWNER: "Owner",
  MANAGER: "Manager",
  STAFF: "Staff",
} as const;

export type StoreRole = (typeof STORE_ROLE)[keyof typeof STORE_ROLE];

export const STORE_ROLE_LABEL: Record<StoreRole, string> = {
  [STORE_ROLE.OWNER]: "Owner",
  [STORE_ROLE.MANAGER]: "Manager",
  [STORE_ROLE.STAFF]: "Staff",
};

/** A role that may be missing: the state holds "" until sign-in or store selection. */
type MaybeRole<Role extends string> = Role | "" | null | undefined;

export const isAdminRole = (role: MaybeRole<UserRole>): boolean => role === USER_ROLE.ADMIN;

export const canManageStore = (role: MaybeRole<UserRole>): boolean =>
  role === USER_ROLE.ADMIN || role === USER_ROLE.STORE_MANAGER;

/** Tickets are also open to the owner and managers of the active store. */
export const canManageTickets = (
  role: MaybeRole<UserRole>,
  storeRole: MaybeRole<StoreRole>
): boolean =>
  canManageStore(role) || storeRole === STORE_ROLE.OWNER || storeRole === STORE_ROLE.MANAGER;
