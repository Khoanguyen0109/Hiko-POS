import { canManageStore, isAdminRole } from "@/constants/roles";
import type { StoreRole, UserRole } from "@/constants/roles";
import { useAppSelector } from "@/redux/hooks";

interface AuthRole {
  /** Empty until the user is signed in. */
  role: UserRole | "";
  /** Role in the active store; empty without one. */
  storeRole: StoreRole | "";
  isAdmin: boolean;
  canManageStore: boolean;
}

/** Roles of the signed-in user, read from the Redux session. */
export const useAuthRole = (): AuthRole => {
  const role = useAppSelector((state) => state.user.role);
  const storeRole = useAppSelector(
    ({ store: { activeStore } }) => activeStore?.role || activeStore?.storeRole || ""
  );

  return {
    role,
    storeRole,
    isAdmin: isAdminRole(role),
    canManageStore: canManageStore(role),
  };
};
