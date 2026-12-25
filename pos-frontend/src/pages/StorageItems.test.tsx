// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import StorageItems from "./StorageItems";

const { updateItem } = vi.hoisted(() => ({ updateItem: vi.fn() }));

const item = {
  _id: "item-1",
  name: "Oat milk",
  code: "OAT",
  unit: "liter",
  currentStock: 4,
  minStock: 0,
  maxStock: 20,
  averageCost: 35000,
  lastPurchaseCost: 36000,
  isActive: true,
};

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
vi.mock("@/shared/hooks/useConfirm", () => ({ useConfirm: () => vi.fn() }));
vi.mock("@/components/shared/FeaturePageHeader", () => ({ default: () => null }));
vi.mock("@/components/storage/StorageItemModal", () => ({ default: () => null }));
vi.mock("@/redux/api/endpoints", () => ({
  useGetStorageItemsQuery: () => ({ data: [item], isLoading: false }),
  useDeleteStorageItemMutation: () => [vi.fn()],
  useUpdateStorageItemMutation: () => [updateItem],
}));

afterEach(cleanup);

test("the toggle sends nothing but the status, so it cannot put old costs back", async () => {
  updateItem.mockReturnValue({ unwrap: () => Promise.resolve({ ...item, isActive: false }) });
  render(<StorageItems />);
  await act(async () => {
    fireEvent.click(screen.getByTitle(/deactivate/i));
  });
  expect(updateItem).toHaveBeenCalledExactlyOnceWith({ id: "item-1", isActive: false });
});
