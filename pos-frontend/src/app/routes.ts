import type { ComponentType } from "react";
import { ROUTES } from "@/constants";
import AccountSettings from "@/pages/AccountSettings";
import CampaignManager from "@/pages/CampaignManager";
import Categories from "@/pages/Categories";
import Customers from "@/pages/Customers";
import Dashboard from "@/pages/Dashboard";
import Dishes from "@/pages/dishes";
import Docs from "@/pages/Docs";
import FeatureToggles from "@/pages/FeatureToggles";
import Home from "@/pages/Home";
import Members from "@/pages/Members";
import Menu from "@/pages/Menu";
import MenuOrder from "@/pages/MenuOrder";
import OrderDetail from "@/pages/OrderDetail";
import Orders from "@/pages/Orders";
import PromotionManager from "@/pages/PromotionManager";
import Recipes from "@/pages/Recipes";
import RedeemReward from "@/pages/RedeemReward";
import RewardPrograms from "@/pages/RewardPrograms";
import ShiftCheckout from "@/pages/ShiftCheckout";
import ShiftTemplates from "@/pages/ShiftTemplates";
import SpendingManager from "@/pages/SpendingManager";
import Storage from "@/pages/Storage";
import StorageItems from "@/pages/StorageItems";
import StorageOverview from "@/pages/StorageOverview";
import Stores from "@/pages/Stores";
import Suppliers from "@/pages/Suppliers";
import Tables from "@/pages/Tables";
import Tickets from "@/pages/Tickets";
import Toppings from "@/pages/Toppings";
import Training from "@/pages/Training";
import WeeklySchedule from "@/pages/WeeklySchedule";

/** Who may open a route. Everybody else goes to the login page, which sends signed-in users home. */
export type RouteAccess = "signedIn" | "storeManager" | "admin";

interface StoreRoute {
  path: string;
  access: RouteAccess;
  Page: ComponentType;
}

/** The routes that need a session and, for users with stores, an active store. */
export const STORE_ROUTES: StoreRoute[] = [
  { path: ROUTES.ROOT, access: "signedIn", Page: Home },
  { path: ROUTES.ORDERS, access: "signedIn", Page: Orders },
  { path: ROUTES.ORDER_DETAIL, access: "signedIn", Page: OrderDetail },
  { path: ROUTES.TABLES, access: "signedIn", Page: Tables },
  { path: ROUTES.MENU, access: "signedIn", Page: Menu },
  { path: ROUTES.MENU_ORDER, access: "signedIn", Page: MenuOrder },
  { path: ROUTES.DASHBOARD, access: "storeManager", Page: Dashboard },
  { path: ROUTES.DISHES, access: "storeManager", Page: Dishes },
  { path: ROUTES.RECIPES, access: "storeManager", Page: Recipes },
  { path: ROUTES.CATEGORIES, access: "storeManager", Page: Categories },
  { path: ROUTES.MEMBERS, access: "admin", Page: Members },
  { path: ROUTES.ACCOUNT_SETTINGS, access: "signedIn", Page: AccountSettings },
  { path: ROUTES.TOPPINGS, access: "storeManager", Page: Toppings },
  { path: ROUTES.PROMOTIONS, access: "storeManager", Page: PromotionManager },
  { path: ROUTES.CAMPAIGNS, access: "storeManager", Page: CampaignManager },
  { path: ROUTES.SPENDING, access: "signedIn", Page: SpendingManager },
  { path: ROUTES.SHIFT_CHECKOUT, access: "signedIn", Page: ShiftCheckout },
  { path: ROUTES.REDEEM_REWARD, access: "signedIn", Page: RedeemReward },
  { path: ROUTES.SCHEDULES, access: "signedIn", Page: WeeklySchedule },
  { path: ROUTES.SHIFT_TEMPLATES, access: "storeManager", Page: ShiftTemplates },
  { path: ROUTES.STORAGE, access: "signedIn", Page: Storage },
  { path: ROUTES.STORAGE_OVERVIEW, access: "storeManager", Page: StorageOverview },
  { path: ROUTES.STORAGE_ITEMS, access: "storeManager", Page: StorageItems },
  { path: ROUTES.SUPPLIERS, access: "storeManager", Page: Suppliers },
  { path: ROUTES.STORES, access: "admin", Page: Stores },
  { path: ROUTES.TICKETS, access: "signedIn", Page: Tickets },
  { path: ROUTES.REWARD_PROGRAMS, access: "storeManager", Page: RewardPrograms },
  { path: ROUTES.CUSTOMERS, access: "storeManager", Page: Customers },
  { path: ROUTES.DOCS, access: "signedIn", Page: Docs },
  { path: `${ROUTES.DOCS}/:docId`, access: "signedIn", Page: Docs },
  { path: ROUTES.FEATURE_TOGGLES, access: "signedIn", Page: FeatureToggles },
  { path: ROUTES.TRAINING, access: "signedIn", Page: Training },
];

const HEADER_HIDDEN_PATHS: string[] = [ROUTES.AUTH, ROUTES.SELECT_STORE];

export const hasHeader = (pathname: string): boolean => !HEADER_HIDDEN_PATHS.includes(pathname);
