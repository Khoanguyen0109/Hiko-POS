// @vitest-environment jsdom
import { cleanup, fireEvent, render as rtlRender, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import Orders from "./Orders";

const render = (ui: ReactElement): ReturnType<typeof rtlRender> =>
  rtlRender(<MemoryRouter>{ui}</MemoryRouter>);

const { getOrders, getAllMembers, errorNotify } = vi.hoisted(() => ({
  getOrders: vi.fn(),
  getAllMembers: vi.fn(),
  errorNotify: vi.fn(),
}));

const members = [
  { _id: "m1", name: "Lan", role: "Staff", isActive: true },
  { _id: "m2", name: "Minh", role: "Manager", isActive: true },
];

const orders = [
  { _id: "o1", orderStatus: "progress", source: "pos" },
  { _id: "o2", orderStatus: "completed", source: "pos" },
  { _id: "o3", orderStatus: "pending", source: "web" },
  { _id: "o4", orderStatus: "cancelled", source: "pos" },
];

let isAdmin = true;
let ordersError: unknown;

vi.mock("@/shared/hooks/useAuthRole", () => ({
  useAuthRole: () => ({ canManageStore: isAdmin }),
}));
vi.mock("@/shared/hooks/useNotify", () => ({
  useNotify: () => ({ error: errorNotify }),
}));
vi.mock("@/features/orders/list/OrderCard", () => ({
  default: ({ order }: { order: { _id: string } }) => <div>order-{order._id}</div>,
}));
vi.mock("@/redux/api/endpoints", () => ({
  useGetOrdersQuery: (params: unknown) => {
    getOrders(params);
    return { data: { data: orders, pagination: null }, isLoading: false, isFetching: false, error: ordersError };
  },
  useGetAllMembersQuery: (args: unknown, options: unknown) => {
    getAllMembers(args, options);
    return { data: members };
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  isAdmin = true;
  ordersError = undefined;
});

test("requests the vietnam-today range and sends the member filters for an admin", () => {
  render(<Orders />);
  expect(getOrders).toHaveBeenLastCalledWith(
    expect.objectContaining({
      status: "all",
      paginate: true,
      page: 1,
      limit: 50,
      createdBy: "all",
      paymentMethod: "all",
      thirdPartyVendor: "all",
    })
  );
  expect(getAllMembers).toHaveBeenCalledWith({ isActive: true }, { skip: false });
});

test("pins the web status to a pending/web filter instead of the date range", () => {
  render(<Orders />);
  fireEvent.click(screen.getByRole("button", { name: /WEB/ }));
  expect(getOrders).toHaveBeenLastCalledWith({
    status: "pending",
    source: "web",
    paginate: true,
    page: 1,
    limit: 50,
  });
});

test("hides the admin filter toggles and skips the member request for a non-admin", () => {
  isAdmin = false;
  render(<Orders />);
  expect(screen.queryByRole("button", { name: "Date" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Staff" })).toBeNull();
  expect(getAllMembers).toHaveBeenCalledWith({ isActive: true }, { skip: true });
  expect(getOrders).toHaveBeenLastCalledWith(
    expect.not.objectContaining({ createdBy: expect.anything() })
  );
});

test("counts each status tab from the loaded page, independently of the active filter", () => {
  render(<Orders />);
  const tab = (label: string): HTMLElement => screen.getByRole("button", { name: new RegExp(label) });
  expect(tab("ALL").textContent).toContain("4");
  expect(tab("INP").textContent).toContain("1");
  expect(tab("COM").textContent).toContain("1");
  expect(tab("CAN").textContent).toContain("1");
});

test("filters the shown orders by the selected status on the frontend", () => {
  render(<Orders />);
  expect(screen.getAllByText(/^order-/)).toHaveLength(4);
  fireEvent.click(screen.getByRole("button", { name: /COM/ }));
  expect(screen.getAllByText(/^order-/)).toHaveLength(1);
  expect(screen.getByText("order-o2")).toBeTruthy();
});

test("opens the created-by filter and lists only active members", () => {
  render(<Orders />);
  fireEvent.click(screen.getByRole("button", { name: "Staff" }));
  expect(screen.getByText("Lan (Staff)")).toBeTruthy();
  expect(screen.getByText("Minh (Manager)")).toBeTruthy();
});

test("notifies on an order request error", () => {
  ordersError = { status: 500 };
  render(<Orders />);
  expect(errorNotify).toHaveBeenCalledWith({ status: 500 });
});
