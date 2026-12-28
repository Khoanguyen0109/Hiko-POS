// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { USER_ROLE } from "@/constants/roles";
import type { UserRole } from "@/constants/roles";
import { V2_UI_STORAGE_KEY } from "@/utils/featureFlags";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";
import type { ApiRequest } from "@/pages/renderPage.testUtils";
import Storage from "./Storage";

const { exportStock } = vi.hoisted(() => ({ exportStock: vi.fn() }));

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
vi.mock("./storageXlsExport", () => ({
  exportStorageStockXls: (...args: unknown[]) => exportStock(...args),
  exportStorageImportsXls: vi.fn(),
  exportStorageExportsXls: vi.fn(),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const stockItem = {
  _id: "i1",
  name: "Matcha powder",
  code: "MAT",
  currentStock: 5,
  minStock: 2,
  unit: "kg",
  averageCost: 100000,
  isActive: true,
};

const importRecord = {
  _id: "imp1",
  storageItemId: { name: "Matcha powder" },
  quantity: 2,
  unit: "kg",
  unitCost: 50000,
  totalCost: 100000,
  source: "supplier",
  supplierName: "Fresh Farms",
  importedBy: { userName: "Lan" },
  importDate: "2026-12-10T00:00:00.000Z",
  status: "completed",
};

const exportRecord = {
  _id: "exp1",
  storageItemId: { name: "Matcha powder" },
  quantity: 1,
  unit: "kg",
  reason: "sale",
  exportedBy: { userName: "Lan" },
  exportDate: "2026-12-10T00:00:00.000Z",
  status: "completed",
};

const startBackend = (): { requests: ApiRequest[] } => {
  const requests: ApiRequest[] = [];
  answerRequests((request) => {
    requests.push(request);
    if (request.url === "/api/storage/item") return [stockItem];
    if (request.url === "/api/storage/import") return [importRecord];
    if (request.url === "/api/storage/export") return [exportRecord];
    if (request.method === "patch" && request.url.includes("/cancel")) return {};
    return {};
  });
  return { requests };
};

const activeStore = { _id: "s1", name: "Hiko District 1", code: "H1", phone: "0900000001", bankName: "", bankAccountNumber: "", bankAccountName: "", bankQrImage: "", role: "Manager" as const };

const renderStorage = async (role: UserRole = USER_ROLE.STORE_MANAGER): Promise<void> => {
  await renderPage(<Storage />, { role, activeStore });
  await screen.findAllByText("Matcha powder");
};

beforeEach(() => {
  vi.clearAllMocks();
});

test("shows the stock of the active store by default", async () => {
  startBackend();
  await renderStorage();
  expect(screen.getAllByText("Matcha powder").length).toBeGreaterThan(0);
});

test("shows the cards and the table in the v2 UI, only the table otherwise", async () => {
  localStorage.setItem(V2_UI_STORAGE_KEY, "true");
  startBackend();
  await renderStorage();
  // StorageStockCard renders a card with the item code visible, inside the mobile-only container.
  expect(document.querySelector(".md\\:hidden")).toBeTruthy();
  expect(document.querySelector(".hidden.md\\:block")).toBeTruthy();
  cleanup();

  localStorage.setItem(V2_UI_STORAGE_KEY, "false");
  startBackend();
  await renderStorage();
  expect(document.querySelector(".md\\:hidden")).toBeNull();
  expect(screen.getAllByText("Matcha powder").length).toBeGreaterThan(0);
});

test("a plain user does not see the management buttons, a manager does", async () => {
  startBackend();
  await renderStorage(USER_ROLE.USER);
  expect(screen.queryByRole("button", { name: "Items" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Suppliers" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Overview" })).toBeNull();
  cleanup();

  startBackend();
  await renderStorage(USER_ROLE.STORE_MANAGER);
  expect(screen.getByRole("button", { name: "Items" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Suppliers" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Overview" })).toBeTruthy();
});

test("requests imports for this week by default when the imports tab opens", async () => {
  const { requests } = startBackend();
  await renderStorage();
  fireEvent.click(screen.getByRole("tab", { name: "Imports" }));
  await waitFor(() => expect(requests.some((r) => r.url === "/api/storage/import")).toBe(true));
  expect(screen.getByText("Fresh Farms")).toBeTruthy();
});

test("requests exports when the exports tab opens, and shows them", async () => {
  const { requests } = startBackend();
  await renderStorage();
  fireEvent.click(screen.getByRole("tab", { name: "Exports" }));
  await waitFor(() => expect(requests.some((r) => r.url === "/api/storage/export")).toBe(true));
  expect(screen.getAllByText("Matcha powder").length).toBeGreaterThan(0);
});

test("cancelling an import asks for confirmation, then cancels it", async () => {
  const { requests } = startBackend();
  await renderStorage();
  fireEvent.click(screen.getByRole("tab", { name: "Imports" }));
  await screen.findByText("Fresh Farms");
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Cancel import" }));
  });
  await waitFor(() => expect(requests.some((r) => r.method === "patch" && r.url === "/api/storage/import/imp1/cancel")).toBe(true));
});

test("filters the stock list by name or code, after a short debounce", async () => {
  startBackend();
  await renderStorage();
  fireEvent.change(screen.getByPlaceholderText("Search stock by name or code..."), { target: { value: "zzz" } });
  // Not yet, before the debounce elapses.
  expect(screen.getAllByText("Matcha powder").length).toBeGreaterThan(0);
  await waitFor(() => expect(screen.queryByText("Matcha powder")).toBeNull(), { timeout: 1000 });
});

test("exports the visible stock to XLS with the active store's name", async () => {
  startBackend();
  await renderStorage();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Export XLS" }));
  });
  expect(exportStock).toHaveBeenCalledExactlyOnceWith({ items: [expect.objectContaining({ code: "MAT" })], storeName: "Hiko District 1" });
});
