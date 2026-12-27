// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Member } from "@/types/member";
import StoreAssignmentModal from "./StoreAssignmentModal";

const { updateMemberStores, enqueueSnackbar, storesResult } = vi.hoisted(() => ({
  updateMemberStores: vi.fn(),
  enqueueSnackbar: vi.fn(),
  storesResult: { current: {} as { data?: unknown; isLoading?: boolean } },
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/redux/api/endpoints", () => ({
  useGetAllStoresQuery: () => storesResult.current,
  useUpdateMemberStoresMutation: () => [updateMemberStores],
}));

const stores = [
  { _id: "64b000000000000000000001", name: "District 1", code: "D1", address: "1 Le Loi", isActive: true },
  { _id: "64b000000000000000000002", name: "District 2", code: "D2", isActive: true },
  { _id: "64b000000000000000000003", name: "Closed", code: "C", isActive: false },
];

const member: Member = {
  _id: "m1",
  name: "Lan",
  phone: "0900000001",
  role: "User",
  salary: 0,
  isActive: true,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  assignedStores: [
    { _id: stores[0]._id, name: "District 1", code: "D1", storeRole: "Manager", isActive: true },
    { _id: stores[2]._id, name: "Closed", code: "C", storeRole: "Staff", isActive: false },
  ],
};

const onClose = vi.fn();

const open = (): void => {
  render(<StoreAssignmentModal isOpen member={member} onClose={onClose} />);
};

const save = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save Assignments" }));
  });
};

beforeEach(() => {
  vi.resetAllMocks();
  storesResult.current = { data: stores };
  updateMemberStores.mockReturnValue({ unwrap: () => Promise.resolve([]) });
});

afterEach(cleanup);

test("starts from the active assignments and lists the open stores", () => {
  open();
  const dialog = within(screen.getByRole("dialog", { name: "Assign Stores — Lan" }));
  expect(dialog.getByText("1 store assigned")).toBeTruthy();
  expect(dialog.queryByText("Closed")).toBeNull();
  expect(dialog.getAllByRole<HTMLSelectElement>("combobox").map(({ value }) => value)).toEqual(["Manager"]);
});

test("saves added stores and changed roles", async () => {
  open();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "Owner" } });
  fireEvent.click(screen.getByText("District 2"));
  expect(screen.getByText("2 stores assigned")).toBeTruthy();
  await save();

  expect(updateMemberStores).toHaveBeenCalledExactlyOnceWith({
    id: "m1",
    assignments: [
      { storeId: stores[0]._id, role: "Owner" },
      { storeId: stores[1]._id, role: "Staff" },
    ],
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Store assignments updated!", { variant: "success" });
  expect(onClose).toHaveBeenCalledOnce();
});

test("removes every store", async () => {
  open();
  fireEvent.click(screen.getByText("District 1"));
  expect(screen.getByText("0 stores assigned")).toBeTruthy();
  expect(screen.queryByRole("combobox")).toBeNull();
  await save();
  expect(updateMemberStores).toHaveBeenCalledExactlyOnceWith({ id: "m1", assignments: [] });
});

test("choosing a role does not remove the store", () => {
  open();
  fireEvent.click(screen.getByRole("combobox"));
  expect(screen.getByText("1 store assigned")).toBeTruthy();
});

test("keeps the sheet open when saving fails", async () => {
  updateMemberStores.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Store not found." } }) });
  open();
  await save();
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Store not found.", { variant: "error" });
  expect(onClose).not.toHaveBeenCalled();
});

test("says so when there are no stores", () => {
  storesResult.current = { data: [] };
  open();
  expect(screen.getByText("No stores available. Create a store first.")).toBeTruthy();
});
