import type { ReactElement, ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { ROUTES } from "@/constants";
import { useAppSelector } from "@/redux/hooks";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import type { RouteAccess } from "./routes";

interface RequireAccessProps {
  access: RouteAccess;
  children: ReactNode;
}

export const RequireAccess = ({ access, children }: RequireAccessProps): ReactElement => {
  const isAuth = useAppSelector((state) => state.user.isAuth);
  const { isAdmin, canManageStore } = useAuthRole();
  const isAllowed: Record<RouteAccess, boolean> = {
    signedIn: true,
    storeManager: canManageStore,
    admin: isAdmin,
  };

  return isAuth && isAllowed[access] ? <>{children}</> : <Navigate to={ROUTES.AUTH} />;
};

interface RequireStoreProps {
  children: ReactNode;
}

/** Sends users who have stores but chose none to the store selection. */
export const RequireStore = ({ children }: RequireStoreProps): ReactElement => {
  const { activeStore, stores } = useAppSelector((state) => state.store);

  return stores.length > 0 && !activeStore ? <Navigate to={ROUTES.SELECT_STORE} /> : <>{children}</>;
};
