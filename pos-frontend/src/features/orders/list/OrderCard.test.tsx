// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ORDER_STATUS } from "@/constants/order";
import { ConfirmProvider } from "@/shared/ui/ConfirmProvider";
import OrderCard from "./OrderCard";

const { deleteOrder, navigate } = vi.hoisted(() => ({ deleteOrder: vi.fn(), navigate: vi.fn() }));

vi.mock("react-router-dom", () => ({ useNavigate: () => navigate }));
vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
vi.mock("@/redux/api/endpoints", () => ({ useDeleteOrderMutation: () => [deleteOrder] }));
vi.mock("@/shared/hooks/useV2Ui", () => ({ useV2Ui: () => ({ v2UiEnabled: false }) }));
vi.mock("@/shared/hooks/useAuthRole", () => ({ useAuthRole: () => ({ canManageStore: true }) }));

const order = {
  _id: "order-12345678",
  orderStatus: ORDER_STATUS.PENDING,
  customerDetails: { name: "Lan" },
  bills: { totalWithTax: 50000 },
  items: [],
  createdAt: "2026-12-26T03:00:00.000Z",
};

beforeEach(() => {
  deleteOrder.mockReset().mockReturnValue({ unwrap: () => Promise.resolve() });
  navigate.mockReset();
  render(
    <ConfirmProvider>
      <OrderCard order={order} />
    </ConfirmProvider>
  );
  fireEvent.click(screen.getByTitle("Delete Order (Admin Only)"));
});

afterEach(cleanup);

const answer = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name }));
  });
};

test("asks before deleting, and does not open the order", async () => {
  expect(screen.getByRole("dialog", { name: "Delete order" }).textContent).toContain("Customer: Lan");
  expect(deleteOrder).not.toHaveBeenCalled();

  await answer("Delete");
  expect(deleteOrder).toHaveBeenCalledExactlyOnceWith("order-12345678");
  expect(navigate).not.toHaveBeenCalled();
});

test("keeps the order when the dialog is cancelled", async () => {
  await answer("Cancel");
  expect(deleteOrder).not.toHaveBeenCalled();
  expect(navigate).not.toHaveBeenCalled();
});
