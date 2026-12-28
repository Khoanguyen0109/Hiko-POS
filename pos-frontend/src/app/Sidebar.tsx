import type { ReactElement } from "react";
import { useEffect, useRef } from "react";
import { BiSolidDish } from "react-icons/bi";
import { MdClose, MdMenu } from "react-icons/md";
import { ROUTES } from "@/constants";
import { useSidebarNav } from "./useSidebarNav";
import Tooltip from "@/shared/ui/Tooltip";

export interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onOpen?: () => void;
}

const Sidebar = ({ isOpen, onClose, onOpen }: SidebarProps): ReactElement => {
  const { location, v2UiEnabled, isActive, handleNav, navSections, webOrderCount } = useSidebarNav(onClose);

  const sidebarRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent): void => {
      const target = event.target as Node | null;
      if (
        sidebarRef.current &&
        target &&
        !sidebarRef.current.contains(target) &&
        !(target instanceof Element && target.closest("[data-sidebar-toggle]"))
      ) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  return (
    <>
      {/* New order FAB — hidden on the menu-order page */}
      {location.pathname !== ROUTES.MENU_ORDER && (
        <button
          onClick={() => {
            handleNav(ROUTES.MENU_ORDER);
          }}
          className={`fixed bottom-4 right-4 z-30 bg-brand text-content rounded-full p-3 md:p-4 shadow-lg ${
            v2UiEnabled ? "hidden lg:flex" : ""
          }`}
        >
          <BiSolidDish size={28} />
        </button>
      )}

      {/* Backdrop — only when fully expanded */}
      <div
        className={`fixed inset-0 bg-black/50 z-40 transition-opacity duration-300 ${
          isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={onClose}
      />

      {/* Sidebar — mobile: slide in/out fully, desktop: collapse to icons */}
      <aside
        ref={sidebarRef}
        className={`fixed top-0 left-0 h-full bg-surface border-r border-line z-50 flex flex-col transition-all duration-300 ease-in-out ${
          isOpen ? "w-64 translate-x-0" : "w-[56px] translate-x-0"
        }`}
      >
        {/* Sidebar header */}
        <div className="flex items-center justify-between px-3 py-4 border-b border-line min-h-[57px]">
          {isOpen ? (
            <>
              <span className="text-content text-lg font-bold tracking-wide ml-1">Menu</span>
              <Tooltip label="Close menu">
                <button
                  onClick={onClose}
                  className="p-1 rounded-lg hover:bg-surface-input transition-colors"
                  aria-label="Close menu"
                >
                  <MdClose size={20} className="text-content-muted" />
                </button>
              </Tooltip>
            </>
          ) : (
            <Tooltip label="Open menu">
              <button
                onClick={onOpen}
                className="p-1 rounded-lg hover:bg-surface-input transition-colors mx-auto"
                data-sidebar-toggle
                aria-label="Open menu"
              >
                <MdMenu size={20} className="text-content-muted" />
              </button>
            </Tooltip>
          )}
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-3 scrollbar-hide">
          {navSections.map((section, index) => (
            <div key={section.label}>
              {isOpen && (
                <p className="px-3 mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#666]">
                  {section.label}
                </p>
              )}
              {!isOpen && index !== 0 && <hr className="border-line mx-1 my-1" />}
              <div className="space-y-0.5">
                {section.items.map((item) => (
                  <Tooltip key={item.path} label={item.label} disabled={isOpen} className="w-full">
                    <button
                      onClick={() => handleNav(item.path)}
                      aria-label={item.label}
                      className={`w-full flex items-center gap-3 rounded-lg text-sm font-medium transition-colors ${
                        isOpen ? "px-3 py-2.5" : "px-0 py-2.5 justify-center"
                      } ${
                        isActive(item.path)
                          ? "bg-brand/15 text-brand"
                          : "text-content-muted hover:bg-surface-input hover:text-content"
                      }`}
                    >
                      <span className="relative flex-shrink-0">
                        {item.icon}
                        {item.path === ROUTES.ORDERS && webOrderCount > 0 ? (
                          <span className="absolute -top-2 -right-2 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[10px] leading-4 text-center">
                            {webOrderCount > 9 ? "9+" : webOrderCount}
                          </span>
                        ) : null}
                      </span>
                      {isOpen && <span className="whitespace-nowrap">{item.label}</span>}
                    </button>
                  </Tooltip>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Sidebar footer */}
        <div className="px-3 py-3 border-t border-line">
          {isOpen ? (
            <p className="text-[#666] text-xs text-center">Hiko POS</p>
          ) : (
            <p className="text-[#666] text-[10px] text-center font-bold">H</p>
          )}
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
