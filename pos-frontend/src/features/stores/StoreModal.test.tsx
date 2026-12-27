// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setActiveStore, setStores } from "@/redux/slices/storeSlice";
import StoreModal from "./StoreModal";

const { createStore, updateStore, enqueueSnackbar, dispatch, session } = vi.hoisted(() => ({
  createStore: vi.fn(),
  updateStore: vi.fn(),
  enqueueSnackbar: vi.fn(),
  dispatch: vi.fn(),
  session: { store: { stores: [] as unknown[], activeStore: null as unknown } },
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("react-redux", () => ({
  useDispatch: () => dispatch,
  useSelector: (select: (state: unknown) => unknown) => select(session),
}));
vi.mock("@/redux/api/endpoints", () => ({
  useCreateStoreMutation: () => [createStore, { isLoading: false }],
  useUpdateStoreMutation: () => [updateStore, { isLoading: false }],
}));

const store = {
  _id: "s1",
  name: "Hiko",
  code: "HK1",
  address: "1 Le Loi",
  phone: "0281234567",
  mapUrl: "https://maps.google.com/?q=1",
  bankName: "Techcombank",
  bankAccountNumber: "0123",
  bankAccountName: "HIKO",
  bankQrImage: "https://hiko.vn/qr.png",
  isActive: true,
  settings: { currency: "VND", timezone: "Asia/Ho_Chi_Minh", openTime: "07:30", closeTime: "22:00" },
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};
const onClose = vi.fn();

const NAME = "Enter store name";
const CODE = "e.g. STORE01";
const ADDRESS = "Store address";
const PHONE = "Store phone number";
const MAP = "https://maps.google.com/...";
const BANK = "Techcombank";
const ACCOUNT_NUMBER = "1907 4858 4830 12";
const ACCOUNT_NAME = "HKD THE HIKO MATCHA";
const QR = "/bank-qr-hvb.jpg";

const type = (placeholder: string, value: string): void => {
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
};
const pick = (index: number, value: string): void => {
  fireEvent.change(screen.getAllByRole("combobox")[index], { target: { value } });
};
const times = (): NodeListOf<HTMLInputElement> => document.querySelectorAll<HTMLInputElement>('input[type="time"]');

const save = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

const openCreate = (): void => {
  render(<StoreModal isOpen onClose={onClose} mode="create" />);
};
const openEdit = (record: typeof store = store): void => {
  render(<StoreModal isOpen onClose={onClose} mode="edit" store={record} />);
};

beforeEach(() => {
  vi.resetAllMocks();
  createStore.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  updateStore.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  session.store = { stores: [], activeStore: null };
});

afterEach(cleanup);

test("creates a store with trimmed text and an upper case code", async () => {
  openCreate();
  type(NAME, " Hiko 2 ");
  type(CODE, "hk2 ");
  type(ADDRESS, " 2 Le Loi ");
  type(PHONE, "028 1234");
  type(MAP, "https://maps.google.com/?q=2");
  type(BANK, " VCB");
  type(ACCOUNT_NUMBER, "0123 456");
  type(ACCOUNT_NAME, "HIKO ");
  type(QR, "https://hiko.vn/qr2.png");
  pick(0, "USD");
  pick(1, "Europe/London");
  fireEvent.change(times()[0], { target: { value: "08:00" } });
  fireEvent.change(times()[1], { target: { value: "21:30" } });
  await save("Create Store");

  expect(createStore).toHaveBeenCalledExactlyOnceWith({
    name: "Hiko 2",
    code: "HK2",
    address: "2 Le Loi",
    phone: "028 1234",
    mapUrl: "https://maps.google.com/?q=2",
    bankName: "VCB",
    bankAccountNumber: "0123 456",
    bankAccountName: "HIKO",
    bankQrImage: "https://hiko.vn/qr2.png",
    settings: { currency: "USD", timezone: "Europe/London", openTime: "08:00", closeTime: "21:30" },
  });
  expect(enqueueSnackbar).toHaveBeenCalledWith("Store created successfully!", expect.objectContaining({ variant: "success" }));
  expect(onClose).toHaveBeenCalledOnce();
});

test("shows the code in upper case while typing", () => {
  openCreate();
  type(CODE, "hk2");
  expect(screen.getByPlaceholderText<HTMLInputElement>(CODE).value).toBe("HK2");
});

test("needs a name and a code of two characters", async () => {
  openCreate();
  type(NAME, " ");
  type(CODE, "H");
  await save("Create Store");
  expect(screen.getByText("Store name is required")).toBeTruthy();
  expect(screen.getByText("Store code must be at least 2 characters")).toBeTruthy();
  expect(createStore).not.toHaveBeenCalled();
});

test("sends only what changed when editing, without the code", async () => {
  openEdit();
  expect(screen.queryByPlaceholderText(CODE)).toBeNull();
  type(NAME, "Hiko One");
  type(BANK, "");
  await save("Update Store");
  expect(updateStore).toHaveBeenCalledExactlyOnceWith({ id: "s1", name: "Hiko One", bankName: "" });
  expect(onClose).toHaveBeenCalledOnce();
});

test("sends all settings when one changed", async () => {
  openEdit();
  fireEvent.change(times()[1], { target: { value: "" } });
  await save("Update Store");
  expect(updateStore).toHaveBeenCalledExactlyOnceWith({
    id: "s1",
    settings: { currency: "VND", timezone: "Asia/Ho_Chi_Minh", openTime: "07:30", closeTime: "" },
  });
});

test("clears every optional text when editing", async () => {
  openEdit();
  for (const placeholder of [ADDRESS, PHONE, MAP, BANK, ACCOUNT_NUMBER, ACCOUNT_NAME, QR]) type(placeholder, "");
  await save("Update Store");
  expect(updateStore).toHaveBeenCalledExactlyOnceWith({
    id: "s1",
    address: "",
    phone: "",
    mapUrl: "",
    bankName: "",
    bankAccountNumber: "",
    bankAccountName: "",
    bankQrImage: "",
  });
});

test("does not save without changes", async () => {
  openEdit();
  await save("Update Store");
  expect(updateStore).not.toHaveBeenCalled();
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("No changes detected", expect.objectContaining({ variant: "info" }));
  expect(onClose).not.toHaveBeenCalled();
});

test("puts the saved store in the session, with the role of the user", async () => {
  const other = { _id: "s2", name: "Other", role: "Staff" };
  const own = { _id: "s1", name: "Hiko", role: "Owner" };
  session.store = { stores: [own, other], activeStore: own };
  updateStore.mockReturnValue({ unwrap: () => Promise.resolve({ _id: "s1", name: "Hiko One" }) });
  openEdit();
  type(NAME, "Hiko One");
  await save("Update Store");
  const saved = { _id: "s1", name: "Hiko One", role: "Owner" };
  expect(dispatch.mock.calls.map(([action]) => action as unknown)).toEqual([
    setStores([saved, other] as never),
    setActiveStore(saved as never),
  ]);
});

test("leaves another active store alone", async () => {
  session.store = { stores: [], activeStore: { _id: "s2", role: "Owner" } };
  updateStore.mockReturnValue({ unwrap: () => Promise.resolve({ _id: "s1", name: "Hiko One" }) });
  openEdit();
  type(NAME, "Hiko One");
  await save("Update Store");
  expect(dispatch).toHaveBeenCalledExactlyOnceWith(setStores([]));
});

test("shows the QR image that is typed", () => {
  openEdit();
  type(QR, "/bank-qr-hvb.jpg");
  expect(screen.getByAltText("Hiko transfer QR").getAttribute("src")).toBe("/bank-qr-hvb.jpg");
});

test("stays open when saving fails", async () => {
  createStore.mockReturnValue({
    unwrap: () => Promise.reject({ status: 400, data: { message: "A store with this code already exists." } }),
  });
  openCreate();
  type(NAME, "Hiko 2");
  type(CODE, "HK1");
  await save("Create Store");
  expect(enqueueSnackbar).toHaveBeenCalledWith("A store with this code already exists.", expect.objectContaining({ variant: "error" }));
  expect(onClose).not.toHaveBeenCalled();
});
