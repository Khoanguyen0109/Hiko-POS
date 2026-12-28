import { ROUTES } from "@/constants";
import Home from "@/features/dashboard/Home";
import { lazyPage } from "./lazyPage";
import type { LazyPage } from "./lazyPage";

// Home is in the first script: it is the page after the login.
const home: LazyPage = { name: "Home", Page: Home, preload: () => Promise.resolve(), reset: () => undefined };
const accountSettings = lazyPage("AccountSettings", () => import("@/features/account/AccountSettings"));
const campaignManager = lazyPage("CampaignManager", () => import("@/features/campaigns/CampaignManager"));
const categories = lazyPage("Categories", () => import("@/features/catalog/categories/Categories"));
const customers = lazyPage("Customers", () => import("@/pages/Customers"));
const dashboard = lazyPage("Dashboard", () => import("@/features/dashboard/Dashboard"));
const dishes = lazyPage("Dishes", () => import("@/features/catalog/dishes"));
const docs = lazyPage("Docs", () => import("@/features/docs/Docs"));
const featureToggles = lazyPage("FeatureToggles", () => import("@/pages/FeatureToggles"));
const members = lazyPage("Members", () => import("@/features/members/Members"));
const menu = lazyPage("Menu", () => import("@/features/orders/menu/Menu"));
const menuOrder = lazyPage("MenuOrder", () => import("@/features/orders/menu/MenuOrder"));
const orderDetail = lazyPage("OrderDetail", () => import("@/features/orders/detail/OrderDetail"));
const orders = lazyPage("Orders", () => import("@/features/orders/list/Orders"));
const promotionManager = lazyPage("PromotionManager", () => import("@/features/promotions/PromotionManager"));
const recipes = lazyPage("Recipes", () => import("@/features/recipes/Recipes"));
const redeemReward = lazyPage("RedeemReward", () => import("@/features/rewards/RedeemReward"));
const rewardPrograms = lazyPage("RewardPrograms", () => import("@/features/rewards/RewardPrograms"));
const shiftCheckout = lazyPage("ShiftCheckout", () => import("@/features/shift-checkout/ShiftCheckout"));
const shiftTemplates = lazyPage("ShiftTemplates", () => import("@/features/schedule/ShiftTemplates"));
const spendingManager = lazyPage("SpendingManager", () => import("@/features/spending/SpendingManager"));
const storage = lazyPage("Storage", () => import("@/features/storage/Storage"));
const storageItems = lazyPage("StorageItems", () => import("@/features/storage/StorageItems"));
const storageOverview = lazyPage("StorageOverview", () => import("@/features/storage/StorageOverview"));
const stores = lazyPage("Stores", () => import("@/features/stores/Stores"));
const suppliers = lazyPage("Suppliers", () => import("@/features/storage/Suppliers"));
const tables = lazyPage("Tables", () => import("@/features/tables/Tables"));
const tickets = lazyPage("Tickets", () => import("@/features/tickets/Tickets"));
const toppings = lazyPage("Toppings", () => import("@/features/catalog/toppings/Toppings"));
const training = lazyPage("Training", () => import("@/features/training/Training"));
const weeklySchedule = lazyPage("WeeklySchedule", () => import("@/features/schedule/WeeklySchedule"));
export const notFound = lazyPage("NotFound", () => import("@/pages/NotFound"));
export const selectStore = lazyPage("SelectStore", () => import("@/pages/SelectStore"));

/** Who may open a route. Everybody else goes to the login page, which sends signed-in users home. */
export type RouteAccess = "signedIn" | "storeManager" | "admin";

interface StoreRoute {
  path: string;
  access: RouteAccess;
  page: LazyPage;
}

/** The routes that need a session and, for users with stores, an active store. */
export const STORE_ROUTES: StoreRoute[] = [
  { path: ROUTES.ROOT, access: "signedIn", page: home },
  { path: ROUTES.ORDERS, access: "signedIn", page: orders },
  { path: ROUTES.ORDER_DETAIL, access: "signedIn", page: orderDetail },
  { path: ROUTES.TABLES, access: "signedIn", page: tables },
  { path: ROUTES.MENU, access: "signedIn", page: menu },
  { path: ROUTES.MENU_ORDER, access: "signedIn", page: menuOrder },
  { path: ROUTES.DASHBOARD, access: "storeManager", page: dashboard },
  { path: ROUTES.DISHES, access: "storeManager", page: dishes },
  { path: ROUTES.RECIPES, access: "storeManager", page: recipes },
  { path: ROUTES.CATEGORIES, access: "storeManager", page: categories },
  { path: ROUTES.MEMBERS, access: "admin", page: members },
  { path: ROUTES.ACCOUNT_SETTINGS, access: "signedIn", page: accountSettings },
  { path: ROUTES.TOPPINGS, access: "storeManager", page: toppings },
  { path: ROUTES.PROMOTIONS, access: "storeManager", page: promotionManager },
  { path: ROUTES.CAMPAIGNS, access: "storeManager", page: campaignManager },
  { path: ROUTES.SPENDING, access: "signedIn", page: spendingManager },
  { path: ROUTES.SHIFT_CHECKOUT, access: "signedIn", page: shiftCheckout },
  { path: ROUTES.REDEEM_REWARD, access: "signedIn", page: redeemReward },
  { path: ROUTES.SCHEDULES, access: "signedIn", page: weeklySchedule },
  { path: ROUTES.SHIFT_TEMPLATES, access: "storeManager", page: shiftTemplates },
  { path: ROUTES.STORAGE, access: "signedIn", page: storage },
  { path: ROUTES.STORAGE_OVERVIEW, access: "storeManager", page: storageOverview },
  { path: ROUTES.STORAGE_ITEMS, access: "storeManager", page: storageItems },
  { path: ROUTES.SUPPLIERS, access: "storeManager", page: suppliers },
  { path: ROUTES.STORES, access: "admin", page: stores },
  { path: ROUTES.TICKETS, access: "signedIn", page: tickets },
  { path: ROUTES.REWARD_PROGRAMS, access: "storeManager", page: rewardPrograms },
  { path: ROUTES.CUSTOMERS, access: "storeManager", page: customers },
  { path: ROUTES.DOCS, access: "signedIn", page: docs },
  { path: `${ROUTES.DOCS}/:docId`, access: "signedIn", page: docs },
  { path: ROUTES.FEATURE_TOGGLES, access: "signedIn", page: featureToggles },
  { path: ROUTES.TRAINING, access: "signedIn", page: training },
];

export const FREQUENT_PAGES = [orders, menuOrder, orderDetail, menu];

const HEADER_HIDDEN_PATHS: string[] = [ROUTES.AUTH, ROUTES.SELECT_STORE];

export const hasHeader = (pathname: string): boolean => !HEADER_HIDDEN_PATHS.includes(pathname);
