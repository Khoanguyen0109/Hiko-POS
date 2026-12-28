import { useCallback, useEffect, useState } from "react";
import type { ReactElement } from "react";
import { MdChat } from "react-icons/md";
import { useLocation } from "react-router-dom";
import { ROUTES } from "@/constants";
import { useV2Ui } from "@/shared/hooks/useV2Ui";
import { useAppSelector } from "@/redux/hooks";
import { useNotify } from "@/shared/hooks/useNotify";
import type CopilotPanel from "./CopilotPanel";

const HIDDEN_PATHS: string[] = [ROUTES.AUTH, ROUTES.SELECT_STORE, ROUTES.MENU_ORDER];

/** The button of the assistant. The panel loads when it is opened for the first time. */
const Copilot = (): ReactElement | null => {
  const { pathname } = useLocation();
  const notify = useNotify();
  const { v2UiEnabled } = useV2Ui() as { v2UiEnabled: boolean };
  const hasActiveStore = useAppSelector((state) => Boolean(state.store.activeStore));
  const [isOpen, setIsOpen] = useState(false);
  const [Panel, setPanel] = useState<typeof CopilotPanel | null>(null);
  const isHidden = !hasActiveStore || HIDDEN_PATHS.includes(pathname);
  const close = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  const open = async (): Promise<void> => {
    setIsOpen(true);
    if (Panel) return;
    try {
      const panelModule = await import("./CopilotPanel");
      setPanel(() => panelModule.default);
    } catch {
      // No automatic reload here: the page behind the button may hold unsaved input.
      setIsOpen(false);
      notify.error("The assistant could not be loaded. Reload the page and try again.", undefined, {
        autoHideDuration: 6000,
      });
    }
  };

  const position = v2UiEnabled
    ? "bottom-[calc(env(safe-area-inset-bottom,0px)+4.75rem)] left-4 lg:bottom-4 lg:left-[72px]"
    : "bottom-4 left-[72px]";

  return (
    <>
      {isHidden || (isOpen && Panel) ? null : (
        <button
          type="button"
          onClick={() => void open()}
          className={`fixed z-30 flex h-12 w-12 items-center justify-center rounded-full bg-brand text-content shadow-lg ${position}`}
          aria-label="Copilot"
          aria-busy={isOpen}
        >
          <MdChat size={22} />
        </button>
      )}
      {Panel ? <Panel isOpen={isOpen && !isHidden} onClose={close} /> : null}
    </>
  );
};

export default Copilot;
