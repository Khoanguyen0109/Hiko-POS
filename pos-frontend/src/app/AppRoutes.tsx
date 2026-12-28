import type { ReactElement } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { ROUTES } from "@/constants";
import Auth from "@/pages/Auth";
import { useAppSelector } from "@/redux/hooks";
import { RequireAccess, RequireStore } from "./guards";
import { PageSlot } from "./PageSlot";
import { notFound, selectStore, STORE_ROUTES } from "./routes";

export const AppRoutes = (): ReactElement => {
  const isAuth = useAppSelector((state) => state.user.isAuth);

  return (
    <Routes>
      <Route path={ROUTES.AUTH} element={isAuth ? <Navigate to={ROUTES.ROOT} /> : <Auth />} />

      <Route
        path={ROUTES.SELECT_STORE}
        element={
          <RequireAccess access="signedIn">
            <PageSlot page={selectStore} />
          </RequireAccess>
        }
      />

      {STORE_ROUTES.map(({ path, access, page }) => (
        <Route
          key={path}
          path={path}
          element={
            <RequireAccess access={access}>
              <RequireStore>
                <PageSlot page={page} />
              </RequireStore>
            </RequireAccess>
          }
        />
      ))}

      <Route path="*" element={<PageSlot page={notFound} />} />
    </Routes>
  );
};
