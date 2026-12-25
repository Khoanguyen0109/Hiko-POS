import type { ReactElement } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { ROUTES } from "@/constants";
import Auth from "@/pages/Auth";
import NotFound from "@/pages/NotFound";
import SelectStore from "@/pages/SelectStore";
import { useAppSelector } from "@/redux/hooks";
import { RequireAccess, RequireStore } from "./guards";
import { STORE_ROUTES } from "./routes";

export const AppRoutes = (): ReactElement => {
  const isAuth = useAppSelector((state) => state.user.isAuth);

  return (
    <Routes>
      <Route path={ROUTES.AUTH} element={isAuth ? <Navigate to={ROUTES.ROOT} /> : <Auth />} />

      <Route
        path={ROUTES.SELECT_STORE}
        element={
          <RequireAccess access="signedIn">
            <SelectStore />
          </RequireAccess>
        }
      />

      {STORE_ROUTES.map(({ path, access, Page }) => (
        <Route
          key={path}
          path={path}
          element={
            <RequireAccess access={access}>
              <RequireStore>
                <Page />
              </RequireStore>
            </RequireAccess>
          }
        />
      ))}

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};
