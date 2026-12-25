import { useCallback, useState } from "react";
import type { ReactElement } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Copilot from "@/components/copilot/Copilot";
import FullScreenLoader from "@/components/shared/FullScreenLoader";
import Header from "@/components/shared/Header";
import Sidebar from "@/components/shared/Sidebar";
import V2Shell from "@/components/v2/V2Shell";
import { ROUTES } from "@/constants";
import { useV2Ui } from "@/hooks/useV2Ui";
import { useAppSelector } from "@/redux/hooks";
import { AppRoutes } from "./AppRoutes";
import { hasHeader } from "./routes";
import { SessionCheckFailure } from "./SessionCheckFailure";
import { usePagePreload } from "./usePagePreload";
import { useSessionCheck } from "./useSessionCheck";

/** The page with the navigation around it, once the session is known. */
export const AppLayout = (): ReactElement => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isAuth = useAppSelector((state) => state.user.isAuth);
  const { v2UiEnabled } = useV2Ui() as { v2UiEnabled: boolean };
  const sessionCheck = useSessionCheck();
  usePagePreload(isAuth && sessionCheck.status === "done");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const closeSidebar = useCallback(() => setIsSidebarOpen(false), []);
  const openSidebar = useCallback(() => setIsSidebarOpen(true), []);

  if (sessionCheck.status === "checking") return <FullScreenLoader />;
  if (sessionCheck.status === "failed") {
    const signInAgain = (): void => {
      sessionCheck.forget();
      void navigate(ROUTES.AUTH, { replace: true });
    };
    return <SessionCheckFailure onRetry={sessionCheck.retry} onSignInAgain={signInAgain} />;
  }

  const content = (
    <>
      {hasHeader(pathname) && <Header />}
      <AppRoutes />
    </>
  );

  return (
    <>
      {isAuth && (
        <div className={v2UiEnabled ? "hidden lg:contents" : "contents"}>
          <Sidebar isOpen={isSidebarOpen} onClose={closeSidebar} onOpen={openSidebar} />
        </div>
      )}
      {isAuth && v2UiEnabled ? (
        <V2Shell>{content}</V2Shell>
      ) : (
        <div className={isAuth ? "ml-[56px] transition-[margin] duration-300" : ""}>{content}</div>
      )}
      {isAuth && <Copilot />}
    </>
  );
};
