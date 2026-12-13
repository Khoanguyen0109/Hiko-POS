import { useEffect, useRef } from "react";
import { FaHome, FaUsers, FaCalendarAlt } from "react-icons/fa";
import {
  MdOutlineReorder,
  MdReceipt,
  MdAccountBalanceWallet,
  MdStorage,
  MdStore,
  MdClose,
  MdCategory,
  MdLocalOffer,
  MdSchedule,
  MdInventory,
  MdBusiness,
  MdMenu,
  MdStar,
  MdPeople,
  MdCardGiftcard,
  MdMenuBook,
  MdCasino,
  MdQrCodeScanner,
  MdCompareArrows,
  MdSchool,
} from "react-icons/md";
import { BiSolidDish } from "react-icons/bi";
import { useNavigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import PropTypes from "prop-types";
import { ROUTES, canManageStore } from "../../constants";
import { useGetOrdersQuery } from "../../redux/api/endpoints";
import { unwrapPaginated } from "../../redux/api/queryResult";
import { useV2Ui } from "../../hooks/useV2Ui";
import Tooltip from "./Tooltip";

function playWebOrderSound() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = 880;
    gain.gain.value = 0.05;
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.18);
    oscillator.onended = () => {
      context.close();
    };
  } catch {
    // Browsers block audio until the cashier has clicked the page.
  }
}

const Sidebar = ({ isOpen, onClose, onOpen }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { v2UiEnabled } = useV2Ui();
  const { role } = useSelector((state) => state.user);
  const activeStore = useSelector((state) => state.store.activeStore);
  const isAdmin = role === "Admin";
  const canManage = canManageStore(role);
  const storeRole = activeStore?.role || activeStore?.storeRole || "";
  const canManageTickets = canManage || storeRole === "Owner" || storeRole === "Manager";

  const sidebarRef = useRef(null);
  const previousWebCount = useRef(null);

  const { data: webOrderResult, isSuccess: webOrdersLoaded } = useGetOrdersQuery(
    { source: "web", status: "pending", paginate: true, page: 1, limit: 1 },
    { skip: !activeStore?._id, pollingInterval: 15000 }
  );
  const webOrderCount = unwrapPaginated(webOrderResult).pagination?.total || 0;

  useEffect(() => {
    if (!webOrdersLoaded) return;
    if (previousWebCount.current === null) {
      previousWebCount.current = webOrderCount;
      return;
    }
    if (webOrderCount > previousWebCount.current) {
      playWebOrderSound();
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification("New web order", {
          body: "A bank transfer request is waiting.",
        });
      } else if (typeof Notification !== "undefined" && Notification.permission === "default") {
        Notification.requestPermission();
      }
    }
    previousWebCount.current = webOrderCount;
  }, [webOrdersLoaded, webOrderCount]);

  const isActive = (path) => {
    if (path === ROUTES.DOCS) {
      return (
        location.pathname === path ||
        location.pathname.startsWith(`${path}/`)
      );
    }
    return location.pathname === path;
  };

  const handleNav = (path) => {
    navigate(path);
    onClose();
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        sidebarRef.current &&
        !sidebarRef.current.contains(event.target) &&
        !event.target.closest("[data-sidebar-toggle]")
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

  const navSections = [
    {
      label: "Main",
      items: [
        { path: ROUTES.ROOT, icon: <FaHome size={18} />, label: "Home" },
        {
          path: ROUTES.ORDERS,
          icon: <MdOutlineReorder size={18} />,
          label: "Orders",
        },
        // {
        //   path: ROUTES.TABLES,
        //   icon: <MdTableBar size={18} />,
        //   label: "Tables",
        // },
        {
          path: ROUTES.DOCS,
          icon: <MdMenuBook size={18} />,
          label: "Documentation",
        },
      ],
    },
    {
      label: "Finance",
      items: [
        {
          path: ROUTES.SPENDING,
          icon: <MdReceipt size={18} />,
          label: "Expenses",
        },
        {
          path: ROUTES.SHIFT_CHECKOUT,
          icon: <MdAccountBalanceWallet size={18} />,
          label: "Shift checkout",
        },
        {
          path: ROUTES.REDEEM_REWARD,
          icon: <MdQrCodeScanner size={18} />,
          label: "Redeem Reward",
        },
      ],
    },
    {
      label: "Inventory",
      items: [
        {
          path: ROUTES.STORAGE,
          icon: <MdStorage size={18} />,
          label: "Storage",
        },
        ...(canManage
          ? [
              {
                path: ROUTES.STORAGE_ITEMS,
                icon: <MdInventory size={18} />,
                label: "Storage Items",
              },
              {
                path: ROUTES.SUPPLIERS,
                icon: <MdBusiness size={18} />,
                label: "Suppliers",
              },
              {
                path: ROUTES.STORAGE_OVERVIEW,
                icon: <MdCompareArrows size={18} />,
                label: "Storage overview",
              },
            ]
          : []),
      ],
    },
    ...(canManage
      ? [
          {
            label: "Menu Management",
            items: [
              {
                path: ROUTES.DISHES,
                icon: <BiSolidDish size={18} />,
                label: "Dishes",
              },
              {
                path: ROUTES.RECIPES,
                icon: <MdMenuBook size={18} />,
                label: "Recipes",
              },
              {
                path: ROUTES.CATEGORIES,
                icon: <MdCategory size={18} />,
                label: "Categories",
              },
              {
                path: ROUTES.TOPPINGS,
                icon: <MdLocalOffer size={18} />,
                label: "Toppings",
              },
              {
                path: ROUTES.PROMOTIONS,
                icon: <MdLocalOffer size={18} />,
                label: "Promotions",
              },
              {
                path: ROUTES.CAMPAIGNS,
                icon: <MdCasino size={18} />,
                label: "Campaigns",
              },
            ],
          },
          {
            label: "Customers & Rewards",
            items: [
              {
                path: ROUTES.CUSTOMERS,
                icon: <MdPeople size={18} />,
                label: "Customers",
              },
              {
                path: ROUTES.REWARD_PROGRAMS,
                icon: <MdCardGiftcard size={18} />,
                label: "Rewards",
              },
            ],
          },
        ]
      : []),
    {
      label: "Schedule",
      items: [
        {
          path: ROUTES.SCHEDULES,
          icon: <FaCalendarAlt size={18} />,
          label: "Schedules",
        },
        {
          path: ROUTES.TRAINING,
          icon: <MdSchool size={18} />,
          label: "Training",
        },
        ...(canManage
          ? [
              {
                path: ROUTES.SHIFT_TEMPLATES,
                icon: <MdSchedule size={18} />,
                label: "Shift Templates",
              },
            ]
          : []),
      ],
    },
    ...(canManageTickets
      ? [
          {
            label: "Tickets",
            items: [
              {
                path: ROUTES.TICKETS,
                icon: <MdStar size={18} />,
                label: "Tickets",
              },
            ],
          },
        ]
      : []),
    ...(isAdmin
      ? [
          {
            label: "Admin",
            items: [
              {
                path: ROUTES.MEMBERS,
                icon: <FaUsers size={18} />,
                label: "Members",
              },
              {
                path: ROUTES.STORES,
                icon: <MdStore size={18} />,
                label: "Stores",
              },
            ],
          },
        ]
      : []),
  ];

  return (
    <>
      {/* New order FAB — hidden on the menu-order page */}
      {location.pathname !== ROUTES.MENU_ORDER && (
        <button
          onClick={() => {
            navigate(ROUTES.MENU_ORDER);
            onClose();
          }}
          className={`fixed bottom-4 right-4 z-30 bg-brand text-[#f5f5f5] rounded-full p-3 md:p-4 shadow-lg ${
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
        className={`fixed top-0 left-0 h-full bg-[#1a1a1a] border-r border-[#343434] z-50 flex flex-col transition-all duration-300 ease-in-out ${
          isOpen
            ? "w-64 translate-x-0"
            : "w-[56px] translate-x-0"
        }`}
      >
        {/* Sidebar header */}
        <div className="flex items-center justify-between px-3 py-4 border-b border-[#343434] min-h-[57px]">
          {isOpen ? (
            <>
              <span className="text-[#f5f5f5] text-lg font-bold tracking-wide ml-1">
                Menu
              </span>
              <Tooltip label="Close menu">
                <button
                  onClick={onClose}
                  className="p-1 rounded-lg hover:bg-[#262626] transition-colors"
                  aria-label="Close menu"
                >
                  <MdClose size={20} className="text-[#ababab]" />
                </button>
              </Tooltip>
            </>
          ) : (
            <Tooltip label="Open menu">
              <button
                onClick={onOpen}
                className="p-1 rounded-lg hover:bg-[#262626] transition-colors mx-auto"
                data-sidebar-toggle
                aria-label="Open menu"
              >
                <MdMenu size={20} className="text-[#ababab]" />
              </button>
            </Tooltip>
          )}
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-3 scrollbar-hide">
          {navSections.map((section) => (
            <div key={section.label}>
              {isOpen && (
                <p className="px-3 mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#666]">
                  {section.label}
                </p>
              )}
              {!isOpen && section !== navSections[0] && (
                <hr className="border-[#343434] mx-1 my-1" />
              )}
              <div className="space-y-0.5">
                {section.items.map((item) => (
                  <Tooltip
                    key={item.path}
                    label={item.label}
                    disabled={isOpen}
                    className="w-full"
                  >
                    <button
                      onClick={() => handleNav(item.path)}
                      aria-label={item.label}
                      className={`w-full flex items-center gap-3 rounded-lg text-sm font-medium transition-colors ${
                        isOpen ? "px-3 py-2.5" : "px-0 py-2.5 justify-center"
                      } ${
                        isActive(item.path)
                          ? "bg-brand/15 text-brand"
                          : "text-[#ababab] hover:bg-[#262626] hover:text-[#f5f5f5]"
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
        <div className="px-3 py-3 border-t border-[#343434]">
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

Sidebar.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onOpen: PropTypes.func,
};

export default Sidebar;
