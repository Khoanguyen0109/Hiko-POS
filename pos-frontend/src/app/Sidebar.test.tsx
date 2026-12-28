// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { USER_ROLE, STORE_ROLE } from "@/constants/roles";
import type { UserRole } from "@/constants/roles";
import { V2_UI_STORAGE_KEY } from "@/utils/featureFlags";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";
import type { SessionStore } from "@/types/store";
import Sidebar from "./Sidebar";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const activeStore = (storeRole: string): SessionStore => ({
  _id: "s1",
  name: "Hiko District 1",
  code: "H1",
  phone: "0900000001",
  bankName: "",
  bankAccountNumber: "",
  bankAccountName: "",
  bankQrImage: "",
  role: storeRole as SessionStore["role"],
});

const startBackend = (): void => {
  answerRequests(() => []);
};

beforeEach(() => {
  vi.clearAllMocks();
});

const renderSidebar = async (role: UserRole, storeRole: string): Promise<void> => {
  startBackend();
  await renderPage(<Sidebar isOpen onClose={vi.fn()} onOpen={vi.fn()} />, {
    role,
    activeStore: activeStore(storeRole),
  });
};

test("a plain staff user sees only the main, finance, inventory stock and schedule sections", async () => {
  await renderSidebar(USER_ROLE.USER, STORE_ROLE.STAFF);
  expect(screen.getByText("Home")).toBeTruthy();
  expect(screen.getByText("Expenses")).toBeTruthy();
  expect(screen.getByText("Storage")).toBeTruthy();
  expect(screen.getByText("Schedules")).toBeTruthy();
  expect(screen.queryByText("Storage Items")).toBeNull();
  expect(screen.queryByText("Dishes")).toBeNull();
  expect(screen.queryByText("Customers")).toBeNull();
  expect(screen.queryByText("Shift Templates")).toBeNull();
  expect(screen.queryByText("Members")).toBeNull();
  expect(screen.queryByText("Stores")).toBeNull();
});

test("a store manager also sees the management-only items, but not the admin section", async () => {
  await renderSidebar(USER_ROLE.STORE_MANAGER, STORE_ROLE.STAFF);
  expect(screen.getByText("Storage Items")).toBeTruthy();
  expect(screen.getByText("Suppliers")).toBeTruthy();
  expect(screen.getByText("Storage overview")).toBeTruthy();
  expect(screen.getByText("Dishes")).toBeTruthy();
  expect(screen.getByText("Customers")).toBeTruthy();
  expect(screen.getByText("Shift Templates")).toBeTruthy();
  expect(screen.queryByText("Members")).toBeNull();
  expect(screen.queryByText("Stores")).toBeNull();
});

test("an admin sees the admin section with members and stores", async () => {
  await renderSidebar(USER_ROLE.ADMIN, STORE_ROLE.STAFF);
  expect(screen.getByText("Members")).toBeTruthy();
  expect(screen.getByText("Stores")).toBeTruthy();
});

test("the owner of the active store sees tickets, even as a plain user", async () => {
  await renderSidebar(USER_ROLE.USER, STORE_ROLE.OWNER);
  expect(screen.getByRole("button", { name: "Tickets" })).toBeTruthy();
});

test("a plain staff member of the active store does not see tickets", async () => {
  await renderSidebar(USER_ROLE.USER, STORE_ROLE.STAFF);
  expect(screen.queryByRole("button", { name: "Tickets" })).toBeNull();
});

test("collapsed sidebar hides the section labels and nav text, but keeps icons and accessible names", async () => {
  startBackend();
  await renderPage(<Sidebar isOpen={false} onClose={vi.fn()} onOpen={vi.fn()} />, {
    role: USER_ROLE.ADMIN,
    activeStore: activeStore(STORE_ROLE.STAFF),
  });
  expect(screen.queryByText("Home")).toBeNull();
  expect(screen.getByRole("button", { name: "Home" })).toBeTruthy();
  expect(screen.getByText("H")).toBeTruthy();
});

test("the new-order FAB is hidden on large screens in the v2 UI, shown otherwise", async () => {
  localStorage.setItem(V2_UI_STORAGE_KEY, "true");
  startBackend();
  await renderPage(<Sidebar isOpen onClose={vi.fn()} onOpen={vi.fn()} />, {
    role: USER_ROLE.ADMIN,
    activeStore: activeStore(STORE_ROLE.STAFF),
  });
  expect(document.querySelector(".fixed.bottom-4.right-4")?.className).toContain("hidden lg:flex");
  cleanup();

  localStorage.setItem(V2_UI_STORAGE_KEY, "false");
  startBackend();
  await renderPage(<Sidebar isOpen onClose={vi.fn()} onOpen={vi.fn()} />, {
    role: USER_ROLE.ADMIN,
    activeStore: activeStore(STORE_ROLE.STAFF),
  });
  expect(document.querySelector(".fixed.bottom-4.right-4")?.className).not.toContain("hidden lg:flex");
});

test("clicking a nav item navigates and closes the sidebar", async () => {
  const onClose = vi.fn();
  startBackend();
  await renderPage(<Sidebar isOpen onClose={onClose} onOpen={vi.fn()} />, {
    role: USER_ROLE.ADMIN,
    activeStore: activeStore(STORE_ROLE.STAFF),
  });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Storage" }));
  });
  expect(onClose).toHaveBeenCalled();
});

test("requests pending web orders for the active store, polling, and skips without one", async () => {
  const requests: { url: string; params: Record<string, unknown> }[] = [];
  answerRequests((request) => {
    requests.push({ url: request.url, params: request.params });
    return [];
  });
  await renderPage(<Sidebar isOpen onClose={vi.fn()} onOpen={vi.fn()} />, { role: USER_ROLE.ADMIN });
  expect(requests.some((r) => r.url === "/api/order")).toBe(false);
  cleanup();

  await renderPage(<Sidebar isOpen onClose={vi.fn()} onOpen={vi.fn()} />, {
    role: USER_ROLE.ADMIN,
    activeStore: activeStore(STORE_ROLE.STAFF),
  });
  const orderRequest = requests.find((r) => r.url === "/api/order");
  expect(orderRequest?.params).toMatchObject({ source: "web", status: "pending", paginate: "true" });
});
