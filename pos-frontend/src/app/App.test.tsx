// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import type { EnhancedStore } from "@reduxjs/toolkit";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError } from "axios";
import type { ReactElement } from "react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { USER_ROLE } from "@/constants/roles";
import type { UserRole } from "@/constants/roles";
import { V2UiProvider } from "@/context/V2UiProvider";
import { getUserData } from "@/https";
import cartReducer from "@/redux/slices/cartSlice";
import customerReducer from "@/redux/slices/customerSlice";
import rewardReducer from "@/redux/slices/rewardSlice";
import storeReducer, { setActiveStore } from "@/redux/slices/storeSlice";
import userReducer, { setUser } from "@/redux/slices/userSlice";
import { V2_UI_STORAGE_KEY } from "@/utils/featureFlags";
import { App } from "./App";
import { FREQUENT_PAGES } from "./routes";

const { page } = vi.hoisted(() => ({
  page: (name: string) => ({ default: (): ReactElement => <main data-testid="page">{name}</main> }),
}));

vi.mock("@/https", () => ({ login: vi.fn(), register: vi.fn(), logout: vi.fn(), getUserData: vi.fn() }));
vi.mock("@/components/shared/Header", () => ({ default: () => <header data-testid="header" /> }));
vi.mock("@/components/shared/Sidebar", () => ({ default: () => <aside data-testid="sidebar" /> }));
vi.mock("@/components/v2/BottomNav", () => ({ default: () => <nav data-testid="bottom-nav" /> }));
vi.mock("@/components/copilot/Copilot", () => ({ default: () => <div data-testid="copilot" /> }));

vi.mock("@/features/account/AccountSettings", () => page("AccountSettings"));
vi.mock("@/pages/Auth", () => page("Auth"));
vi.mock("@/features/campaigns/CampaignManager", () => page("CampaignManager"));
vi.mock("@/features/catalog/categories/Categories", () => page("Categories"));
vi.mock("@/pages/Customers", () => page("Customers"));
vi.mock("@/features/dashboard/Dashboard", () => page("Dashboard"));
vi.mock("@/features/catalog/dishes", () => page("Dishes"));
vi.mock("@/features/docs/Docs", () => page("Docs"));
vi.mock("@/pages/FeatureToggles", () => page("FeatureToggles"));
vi.mock("@/features/dashboard/Home", () => page("Home"));
vi.mock("@/features/members/Members", () => page("Members"));
vi.mock("@/features/orders/menu/Menu", () => page("Menu"));
vi.mock("@/features/orders/menu/MenuOrder", () => page("MenuOrder"));
vi.mock("@/pages/NotFound", () => page("NotFound"));
vi.mock("@/features/orders/detail/OrderDetail", () => page("OrderDetail"));
vi.mock("@/features/orders/list/Orders", () => page("Orders"));
vi.mock("@/features/promotions/PromotionManager", () => page("PromotionManager"));
vi.mock("@/features/recipes/Recipes", () => page("Recipes"));
vi.mock("@/features/rewards/RedeemReward", () => page("RedeemReward"));
vi.mock("@/features/rewards/RewardPrograms", () => page("RewardPrograms"));
vi.mock("@/pages/SelectStore", () => page("SelectStore"));
vi.mock("@/features/shift-checkout/ShiftCheckout", () => page("ShiftCheckout"));
vi.mock("@/features/schedule/ShiftTemplates", () => page("ShiftTemplates"));
vi.mock("@/pages/SpendingManager", () => page("SpendingManager"));
vi.mock("@/features/storage/Storage", () => page("Storage"));
vi.mock("@/features/storage/StorageItems", () => page("StorageItems"));
vi.mock("@/features/storage/StorageOverview", () => page("StorageOverview"));
vi.mock("@/features/stores/Stores", () => page("Stores"));
vi.mock("@/features/storage/Suppliers", () => page("Suppliers"));
vi.mock("@/features/tables/Tables", () => page("Tables"));
vi.mock("@/features/tickets/Tickets", () => page("Tickets"));
vi.mock("@/features/catalog/toppings/Toppings", () => page("Toppings"));
vi.mock("@/features/training/Training", () => page("Training"));
vi.mock("@/features/schedule/WeeklySchedule", () => page("WeeklySchedule"));

const STAFF_PAGES = [
  ["/", "Home"],
  ["/orders", "Orders"],
  ["/orders/o1", "OrderDetail"],
  ["/tables", "Tables"],
  ["/menu", "Menu"],
  ["/menu-order", "MenuOrder"],
  ["/account-settings", "AccountSettings"],
  ["/spending", "SpendingManager"],
  ["/shift-checkout", "ShiftCheckout"],
  ["/redeem-reward", "RedeemReward"],
  ["/schedules", "WeeklySchedule"],
  ["/storage", "Storage"],
  ["/tickets", "Tickets"],
  ["/docs", "Docs"],
  ["/docs/d1", "Docs"],
  ["/feature-toggles", "FeatureToggles"],
  ["/training", "Training"],
] as const;

const MANAGER_PAGES = [
  ["/dashboard", "Dashboard"],
  ["/dishes", "Dishes"],
  ["/recipes", "Recipes"],
  ["/categories", "Categories"],
  ["/toppings", "Toppings"],
  ["/promotions", "PromotionManager"],
  ["/campaigns", "CampaignManager"],
  ["/shift-templates", "ShiftTemplates"],
  ["/storage/overview", "StorageOverview"],
  ["/storage/items", "StorageItems"],
  ["/storage/suppliers", "Suppliers"],
  ["/reward-programs", "RewardPrograms"],
  ["/customers", "Customers"],
] as const;

const ADMIN_PAGES = [
  ["/members", "Members"],
  ["/stores", "Stores"],
] as const;

const STORE_ONE = { _id: "s1", name: "One" };
const STORE_TWO = { _id: "s2", name: "Two" };

let store: EnhancedStore;

const profile = (role: UserRole): object => ({ _id: "u1", name: "Lan", phone: "0900000001", email: "", role });

/** Saves a session, as an earlier login did, and lets the server confirm it. */
const signIn = (role: UserRole, stores: object[] = [STORE_ONE]): void => {
  localStorage.setItem("user", JSON.stringify(profile(role)));
  vi.mocked(getUserData).mockResolvedValue({
    data: { success: true, data: { ...profile(role), stores } },
  } as Awaited<ReturnType<typeof getUserData>>);
};

const start = (path: string): void => {
  window.history.replaceState(null, "", path);
  store = configureStore({ reducer: {
      user: userReducer,
      store: storeReducer,
      cart: cartReducer,
      customer: customerReducer,
      rewards: rewardReducer,
    },
  });
  render(
    <Provider store={store}>
      <V2UiProvider>
        <App />
      </V2UiProvider>
    </Provider>
  );
};

const open = async (path: string): Promise<void> => {
  start(path);
  await screen.findByTestId("page");
};

const shown = (): [path: string, page: string | null] => [
  window.location.pathname,
  screen.getByTestId("page").textContent,
];

const expectShown = (path: string, name: string): Promise<void> =>
  waitFor(() => expect(shown()).toEqual([path, name]));

beforeEach(() => {
  vi.mocked(getUserData).mockReset();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("signed out", () => {
  test.each([...STAFF_PAGES, ...MANAGER_PAGES, ...ADMIN_PAGES, ["/select-store", "SelectStore"] as const])(
    "%s leads to the login page",
    async (path) => {
      await open(path);
      await expectShown("/auth", "Auth");
      expect(getUserData).not.toHaveBeenCalled();
    }
  );

  test("the login page has no header, sidebar, bottom navigation or copilot", async () => {
    await open("/auth");
    expect(shown()).toEqual(["/auth", "Auth"]);
    for (const part of ["header", "sidebar", "bottom-nav", "copilot"]) {
      expect(screen.queryByTestId(part)).toBeNull();
    }
  });

  test("an unknown path shows the not found page with a header", async () => {
    await open("/nowhere");
    expect(shown()).toEqual(["/nowhere", "NotFound"]);
    expect(screen.queryByTestId("header")).not.toBeNull();
  });

  test("signing in leaves the login page for the home page", async () => {
    await open("/auth");
    act(() => {
      store.dispatch(setUser(profile(USER_ROLE.USER) as Parameters<typeof setUser>[0]));
    });
    await expectShown("/", "Home");
  });
});

describe("staff", () => {
  beforeEach(() => signIn(USER_ROLE.USER));

  test.each(STAFF_PAGES)("%s shows %s", async (path, name) => {
    await open(path);
    await expectShown(path, name);
  });

  test.each([...MANAGER_PAGES, ...ADMIN_PAGES])("%s leads to the home page", async (path) => {
    await open(path);
    await expectShown("/", "Home");
  });
});

describe("store manager", () => {
  beforeEach(() => signIn(USER_ROLE.STORE_MANAGER));

  test.each([...STAFF_PAGES, ...MANAGER_PAGES])("%s shows %s", async (path, name) => {
    await open(path);
    await expectShown(path, name);
  });

  test.each(ADMIN_PAGES)("%s leads to the home page", async (path) => {
    await open(path);
    await expectShown("/", "Home");
  });
});

describe("admin", () => {
  beforeEach(() => signIn(USER_ROLE.ADMIN));

  test.each([...STAFF_PAGES, ...MANAGER_PAGES, ...ADMIN_PAGES])("%s shows %s", async (path, name) => {
    await open(path);
    await expectShown(path, name);
  });
});

describe("signed in", () => {
  test("the login page leads to the home page", async () => {
    signIn(USER_ROLE.USER);
    await open("/auth");
    await expectShown("/", "Home");
  });

  test("an unknown path shows the not found page inside the layout", async () => {
    signIn(USER_ROLE.USER);
    await open("/nowhere");
    expect(shown()).toEqual(["/nowhere", "NotFound"]);
    for (const part of ["header", "sidebar", "bottom-nav", "copilot"]) {
      expect(screen.queryByTestId(part)).not.toBeNull();
    }
  });

  test("the store selection has no header", async () => {
    signIn(USER_ROLE.USER);
    await open("/select-store");
    expect(shown()).toEqual(["/select-store", "SelectStore"]);
    expect(screen.queryByTestId("header")).toBeNull();
    expect(screen.queryByTestId("sidebar")).not.toBeNull();
  });

  test("the old UI has no bottom navigation", async () => {
    localStorage.setItem(V2_UI_STORAGE_KEY, "false");
    signIn(USER_ROLE.USER);
    await open("/orders");
    expect(screen.queryByTestId("header")).not.toBeNull();
    expect(screen.queryByTestId("bottom-nav")).toBeNull();
  });
});

test("the pages that staff use most are fetched shortly after the start, once signed in", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const preloads = FREQUENT_PAGES.map((page) => vi.spyOn(page, "preload"));
  const wasPreloaded = (): boolean[] => preloads.map((preload) => preload.mock.calls.length === 1);

  await open("/auth");
  act(() => void vi.advanceTimersByTime(5000));
  expect(wasPreloaded()).toEqual([false, false, false, false]);

  cleanup();
  signIn(USER_ROLE.USER);
  await open("/");
  expect(wasPreloaded()).toEqual([false, false, false, false]);
  act(() => void vi.advanceTimersByTime(5000));
  expect(wasPreloaded()).toEqual([true, true, true, true]);
});

describe("the active store", () => {
  const activeStoreId = (): string | undefined =>
    (store.getState() as { store: { activeStore: { _id: string } | null } }).store.activeStore?._id;

  test("without one, the user chooses first", async () => {
    signIn(USER_ROLE.ADMIN, [STORE_ONE, STORE_TWO]);
    await open("/members");
    await expectShown("/select-store", "SelectStore");
  });

  test("a user without any store gets in", async () => {
    signIn(USER_ROLE.ADMIN, []);
    await open("/members");
    await expectShown("/members", "Members");
  });

  test("the saved one is restored with the data of the server", async () => {
    localStorage.setItem("activeStore", JSON.stringify({ _id: "s2", name: "Old name" }));
    signIn(USER_ROLE.USER, [STORE_ONE, STORE_TWO]);
    await open("/orders");
    await expectShown("/orders", "Orders");
    expect(JSON.parse(localStorage.getItem("activeStore") ?? "")).toEqual(STORE_TWO);
  });

  test("the only store is chosen, also instead of a saved one that the user lost", async () => {
    signIn(USER_ROLE.USER, [STORE_ONE]);
    await open("/orders");
    expect(activeStoreId()).toBe("s1");
    cleanup();

    localStorage.setItem("activeStore", JSON.stringify(STORE_TWO));
    await open("/orders");
    expect(activeStoreId()).toBe("s1");
  });

  test("leaving the store leads to the selection", async () => {
    signIn(USER_ROLE.USER, [STORE_ONE, STORE_TWO]);
    localStorage.setItem("activeStore", JSON.stringify(STORE_ONE));
    await open("/orders");
    act(() => {
      store.dispatch(setActiveStore(null));
    });
    await expectShown("/select-store", "SelectStore");
  });
});

/** What the server answers to the session check, or no status when it does not answer. */
const failSessionCheck = (status?: number): void => {
  const error = new AxiosError("failed");
  if (status) error.response = { status, data: {} } as AxiosError["response"];
  vi.mocked(getUserData).mockRejectedValueOnce(error);
};

test.each([
  ["an invalid token or a deleted user", 401],
  ["a deactivated user", 403],
])("a session that the server refuses is removed: %s", async (_name, status) => {
  signIn(USER_ROLE.ADMIN);
  localStorage.setItem("accessToken", "token-1");
  failSessionCheck(status);

  await open("/orders");

  await expectShown("/auth", "Auth");
  expect(localStorage.getItem("user")).toBeNull();
  expect(localStorage.getItem("accessToken")).toBeNull();
});

describe.each([
  ["no answer", undefined],
  ["a server error", 500],
])("after %s to the session check", (_name, status) => {
  beforeEach(async () => {
    signIn(USER_ROLE.USER);
    localStorage.setItem("accessToken", "token-1");
    failSessionCheck(status);
    start("/orders");
    await screen.findByRole("alert");
  });

  test("the session stays, and nothing of the app is shown without a user", () => {
    expect(localStorage.getItem("user")).not.toBeNull();
    expect(localStorage.getItem("accessToken")).toBe("token-1");
    expect(window.location.pathname).toBe("/orders");
    for (const part of ["page", "header", "sidebar", "bottom-nav", "copilot"]) {
      expect(screen.queryByTestId(part)).toBeNull();
    }
  });

  test("trying again opens the page once the server answers", async () => {
    failSessionCheck(status);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.queryByRole("alert")).toBeNull();
    await screen.findByRole("alert");

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByTestId("page");
    expect(shown()).toEqual(["/orders", "Orders"]);
    expect(getUserData).toHaveBeenCalledTimes(3);
  });

  test("signing in again removes the session and opens the login page", async () => {
    localStorage.setItem("activeStore", JSON.stringify(STORE_ONE));
    fireEvent.click(screen.getByRole("button", { name: "Sign in again" }));
    await expectShown("/auth", "Auth");
    for (const key of ["user", "accessToken", "activeStore"]) {
      expect(localStorage.getItem(key)).toBeNull();
    }
    expect(getUserData).toHaveBeenCalledTimes(1);
  });
});

test("signing in again also leaves an address without a page", async () => {
  signIn(USER_ROLE.USER);
  failSessionCheck(500);
  start("/nowhere");
  fireEvent.click(await screen.findByRole("button", { name: "Sign in again" }));
  await expectShown("/auth", "Auth");
});
