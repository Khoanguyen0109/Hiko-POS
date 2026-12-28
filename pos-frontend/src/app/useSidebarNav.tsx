import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BiSolidDish } from "react-icons/bi";
import { FaCalendarAlt, FaHome, FaUsers } from "react-icons/fa";
import {
  MdAccountBalanceWallet,
  MdBusiness,
  MdCardGiftcard,
  MdCasino,
  MdCategory,
  MdCompareArrows,
  MdInventory,
  MdLocalOffer,
  MdMenuBook,
  MdOutlineReorder,
  MdPeople,
  MdQrCodeScanner,
  MdReceipt,
  MdSchedule,
  MdSchool,
  MdStar,
  MdStorage,
  MdStore,
} from "react-icons/md";
import { ROUTES } from "@/constants";
import { canManageTickets } from "@/constants/roles";
import { ORDER_STATUS } from "@/constants/order";
import { useGetOrdersQuery } from "@/redux/api/endpoints";
import { unwrapPaginated } from "@/redux/api/queryResult";
import { useAppSelector } from "@/redux/hooks";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import { useV2Ui } from "@/shared/hooks/useV2Ui";

export interface NavItem {
  path: string;
  icon: ReactNode;
  label: string;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

function playWebOrderSound(): void {
  try {
    const webkitAudioContext = (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
    const AudioContextClass = window.AudioContext || webkitAudioContext;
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

interface QueryResult {
  data?: unknown;
  isSuccess: boolean;
}

export interface SidebarNav {
  navigate: (path: string) => void;
  location: ReturnType<typeof useLocation>;
  v2UiEnabled: boolean;
  isActive: (path: string) => boolean;
  handleNav: (path: string) => void;
  navSections: NavSection[];
  webOrderCount: number;
}

/** State and requests behind the sidebar: role-gated navigation and the pending web order badge/sound. */
export const useSidebarNav = (onClose: () => void): SidebarNav => {
  const navigate = useNavigate();
  const location = useLocation();
  const { v2UiEnabled } = useV2Ui();
  const activeStore = useAppSelector((state) => state.store.activeStore);
  const { role, storeRole, isAdmin, canManageStore: canManage } = useAuthRole();
  const showTickets = canManageTickets(role, storeRole);

  const previousWebCount = useRef<number | null>(null);

  const { data: webOrderResult, isSuccess: webOrdersLoaded } = useGetOrdersQuery(
    { source: "web", status: ORDER_STATUS.PENDING, paginate: true, page: 1, limit: 1 },
    { skip: !activeStore?._id, pollingInterval: 15000 }
  ) as QueryResult;
  const { pagination } = unwrapPaginated(webOrderResult) as { pagination?: { total?: number } | null };
  const webOrderCount = pagination?.total || 0;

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
        void Notification.requestPermission();
      }
    }
    previousWebCount.current = webOrderCount;
  }, [webOrdersLoaded, webOrderCount]);

  const isActive = (path: string): boolean => {
    if (path === ROUTES.DOCS) {
      return location.pathname === path || location.pathname.startsWith(`${path}/`);
    }
    return location.pathname === path;
  };

  const handleNav = (path: string): void => {
    navigate(path);
    onClose();
  };

  const navSections: NavSection[] = [
    {
      label: "Main",
      items: [
        { path: ROUTES.ROOT, icon: <FaHome size={18} />, label: "Home" },
        { path: ROUTES.ORDERS, icon: <MdOutlineReorder size={18} />, label: "Orders" },
        { path: ROUTES.DOCS, icon: <MdMenuBook size={18} />, label: "Documentation" },
      ],
    },
    {
      label: "Finance",
      items: [
        { path: ROUTES.SPENDING, icon: <MdReceipt size={18} />, label: "Expenses" },
        { path: ROUTES.SHIFT_CHECKOUT, icon: <MdAccountBalanceWallet size={18} />, label: "Shift checkout" },
        { path: ROUTES.REDEEM_REWARD, icon: <MdQrCodeScanner size={18} />, label: "Redeem Reward" },
      ],
    },
    {
      label: "Inventory",
      items: [
        { path: ROUTES.STORAGE, icon: <MdStorage size={18} />, label: "Storage" },
        ...(canManage
          ? [
              { path: ROUTES.STORAGE_ITEMS, icon: <MdInventory size={18} />, label: "Storage Items" },
              { path: ROUTES.SUPPLIERS, icon: <MdBusiness size={18} />, label: "Suppliers" },
              { path: ROUTES.STORAGE_OVERVIEW, icon: <MdCompareArrows size={18} />, label: "Storage overview" },
            ]
          : []),
      ],
    },
    ...(canManage
      ? [
          {
            label: "Menu Management",
            items: [
              { path: ROUTES.DISHES, icon: <BiSolidDish size={18} />, label: "Dishes" },
              { path: ROUTES.RECIPES, icon: <MdMenuBook size={18} />, label: "Recipes" },
              { path: ROUTES.CATEGORIES, icon: <MdCategory size={18} />, label: "Categories" },
              { path: ROUTES.TOPPINGS, icon: <MdLocalOffer size={18} />, label: "Toppings" },
              { path: ROUTES.PROMOTIONS, icon: <MdLocalOffer size={18} />, label: "Promotions" },
              { path: ROUTES.CAMPAIGNS, icon: <MdCasino size={18} />, label: "Campaigns" },
            ],
          },
          {
            label: "Customers & Rewards",
            items: [
              { path: ROUTES.CUSTOMERS, icon: <MdPeople size={18} />, label: "Customers" },
              { path: ROUTES.REWARD_PROGRAMS, icon: <MdCardGiftcard size={18} />, label: "Rewards" },
            ],
          },
        ]
      : []),
    {
      label: "Schedule",
      items: [
        { path: ROUTES.SCHEDULES, icon: <FaCalendarAlt size={18} />, label: "Schedules" },
        { path: ROUTES.TRAINING, icon: <MdSchool size={18} />, label: "Training" },
        ...(canManage
          ? [{ path: ROUTES.SHIFT_TEMPLATES, icon: <MdSchedule size={18} />, label: "Shift Templates" }]
          : []),
      ],
    },
    ...(showTickets
      ? [{ label: "Tickets", items: [{ path: ROUTES.TICKETS, icon: <MdStar size={18} />, label: "Tickets" }] }]
      : []),
    ...(isAdmin
      ? [
          {
            label: "Admin",
            items: [
              { path: ROUTES.MEMBERS, icon: <FaUsers size={18} />, label: "Members" },
              { path: ROUTES.STORES, icon: <MdStore size={18} />, label: "Stores" },
            ],
          },
        ]
      : []),
  ];

  return { navigate, location, v2UiEnabled, isActive, handleNav, navSections, webOrderCount };
};
