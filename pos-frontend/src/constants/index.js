export const ROUTES = {
  ROOT: "/",
  AUTH: "/auth",
  SELECT_STORE: "/select-store",
  ORDERS: "/orders",
  ORDER_DETAIL: "/orders/:orderId",
  TABLES: "/tables",
  MENU: "/menu",
  DASHBOARD: "/dashboard",
  MENU_ORDER: "/menu-order",
  DISHES: "/dishes",
  RECIPES: "/recipes",
  CATEGORIES: "/categories",
  MEMBERS: "/members",
  ACCOUNT_SETTINGS: "/account-settings",
  SETTINGS: "/settings",
  TOPPINGS: "/toppings",
  PROMOTIONS: "/promotions",
  CAMPAIGNS: "/campaigns",
  REDEEM_REWARD: "/redeem-reward",
  SPENDING: "/spending",
  SHIFT_CHECKOUT: "/shift-checkout",
  SCHEDULES: "/schedules",
  SHIFT_TEMPLATES: "/shift-templates",
  STORAGE: "/storage",
  STORAGE_OVERVIEW: "/storage/overview",
  STORAGE_ITEMS: "/storage/items",
  SUPPLIERS: "/storage/suppliers",
  STORES: "/stores",
  TICKETS: "/tickets",
  REWARD_PROGRAMS: "/reward-programs",
  CUSTOMERS: "/customers",
  DOCS: "/docs",
  FEATURE_TOGGLES: "/feature-toggles",
  TRAINING: "/training"
};

// Route configurations for optimized rendering
export const PUBLIC_ROUTES = [
  {
    path: ROUTES.AUTH,
    requiresAuth: false,
    componentName: "Login",
    redirectIfAuth: ROUTES.ROOT // Redirect authenticated users
  }
];

export const PROTECTED_ROUTES = [
  {
    path: ROUTES.ROOT,
    componentName: "Home"
  },
  {
    path: ROUTES.ORDERS,
    componentName: "Orders"
  },
  {
    path: ROUTES.ORDER_DETAIL,
    componentName: "OrderDetail"
  },
  {
    path: ROUTES.TABLES,
    componentName: "Tables"
  },
  {
    path: ROUTES.MENU,
    componentName: "Menu"
  },
  {
    path: ROUTES.MENU_ORDER,
    componentName: "MenuOrder"
  },
  {
    path: ROUTES.DASHBOARD,
    componentName: "Dashboard",
    storeManager: true
  },
  {
    path: ROUTES.DISHES,
    componentName: "Dishes",
    storeManager: true
  },
  {
    path: ROUTES.RECIPES,
    componentName: "Recipes",
    storeManager: true
  },
  {
    path: ROUTES.CATEGORIES,
    componentName: "Categories",
    storeManager: true
  },
  {
    path: ROUTES.MEMBERS,
    componentName: "Members",
    adminOnly: true
  },
  {
    path: ROUTES.ACCOUNT_SETTINGS,
    componentName: "AccountSettings"
  },
  {
    path: ROUTES.TOPPINGS,
    componentName: "Toppings",
    storeManager: true
  },
  {
    path: ROUTES.PROMOTIONS,
    componentName: "PromotionManager",
    storeManager: true
  },
  {
    path: ROUTES.CAMPAIGNS,
    componentName: "CampaignManager",
    storeManager: true
  },
  {
    path: ROUTES.SPENDING,
    componentName: "SpendingManager"
  },
  {
    path: ROUTES.SHIFT_CHECKOUT,
    componentName: "ShiftCheckout"
  },
  {
    path: ROUTES.REDEEM_REWARD,
    componentName: "RedeemReward"
  },
  {
    path: ROUTES.SCHEDULES,
    componentName: "WeeklySchedule",
  },
  {
    path: ROUTES.SHIFT_TEMPLATES,
    componentName: "ShiftTemplates",
    storeManager: true
  },
  {
    path: ROUTES.STORAGE,
    componentName: "Storage"
  },
  {
    path: ROUTES.STORAGE_OVERVIEW,
    componentName: "StorageOverview",
    storeManager: true
  },
  {
    path: ROUTES.STORAGE_ITEMS,
    componentName: "StorageItems",
    storeManager: true
  },
  {
    path: ROUTES.SUPPLIERS,
    componentName: "Suppliers",
    storeManager: true
  },
  {
    path: ROUTES.STORES,
    componentName: "Stores",
    adminOnly: true
  },
  {
    path: ROUTES.TICKETS,
    componentName: "Tickets"
  },
  {
    path: ROUTES.REWARD_PROGRAMS,
    componentName: "RewardPrograms",
    storeManager: true
  },
  {
    path: ROUTES.CUSTOMERS,
    componentName: "Customers",
    storeManager: true
  },
  {
    path: ROUTES.DOCS,
    componentName: "Docs"
  },
  {
    path: `${ROUTES.DOCS}/:docId`,
    componentName: "Docs"
  },
  {
    path: ROUTES.FEATURE_TOGGLES,
    componentName: "FeatureToggles"
  },
  {
    path: ROUTES.TRAINING,
    componentName: "Training"
  }
];

// Routes where header should be hidden
export const HEADER_HIDDEN_ROUTES = [ROUTES.AUTH, ROUTES.SELECT_STORE];

export const userRoles = {
  ADMIN: "Admin",
  STORE_MANAGER: "Store manager",
  USER: "User",
};

export const canManageStore = (role) =>
  role === userRoles.ADMIN || role === userRoles.STORE_MANAGER;