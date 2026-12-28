// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps, ReactElement } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import ExtraWorkModal from "./ExtraWorkModal";

const { createExtraWork, enqueueSnackbar, role, query } = vi.hoisted(() => ({
  createExtraWork: vi.fn(),
  enqueueSnackbar: vi.fn(),
  role: { isAdmin: true },
  query: { members: [] as unknown[] },
}));

const stores = [
  { _id: "s1", name: "Hiko 1", code: "H1", isActive: true },
  { _id: "s2", name: "Hiko 2", code: "H2", isActive: true },
  { _id: "s3", name: "Closed", code: "H3", isActive: false },
];
const member = (id: string, name: string, storeIds: string[], changes: object = {}): object => ({
  _id: id,
  name,
  role: "User",
  isActive: true,
  salary: 25000,
  assignedStores: storeIds.map((_id) => ({ _id, isActive: true })),
  ...changes,
});
const members = [
  member("m1", "Lan", ["s1"]),
  member("m2", "Minh", ["s1", "s2"], { salary: 30000.5 }),
  member("m3", "Boss", ["s1"], { role: "Admin" }),
  member("m4", "Gone", ["s1"], { isActive: false }),
  member("m5", "New", ["s1"], { salary: 0 }),
];

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("react-redux", () => ({
  useDispatch: vi.fn(),
  useSelector: (select: (state: unknown) => unknown) =>
    select({ store: { activeStore: stores[0], stores: [stores[0]] } }),
}));
vi.mock("@/shared/hooks/useAuthRole", () => ({ useAuthRole: () => role }));
vi.mock("@/redux/api/endpoints", () => ({
  useGetAllMembersQuery: () => ({ data: query.members }),
  useGetAllStoresQuery: () => ({ data: stores }),
  useCreateExtraWorkMutation: () => [createExtraWork, { isLoading: false }],
}));

const onClose = vi.fn();
const modal = (props: Partial<ComponentProps<typeof ExtraWorkModal>> = {}): ReactElement => (
  <ExtraWorkModal isOpen onClose={onClose} {...props} />
);

const input = (name: string): HTMLInputElement => {
  const element = document.querySelector<HTMLInputElement>(`[name="${name}"]`);
  if (!element) throw new Error(`No input ${name}`);
  return element;
};
const type = (name: string, value: string): void => {
  fireEvent.change(input(name), { target: { value } });
};
const memberInput = (): HTMLInputElement => screen.getByPlaceholderText("Search member by name...");
const memberNames = (): (string | null)[] => {
  fireEvent.focus(memberInput());
  return screen.getAllByRole("option").filter((option) => option.tagName === "LI").map(({ textContent }) => textContent);
};
const pickMember = (name: string): void => {
  fireEvent.focus(memberInput());
  fireEvent.mouseDown(screen.getByText(name));
};
const save = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Create Entry" }));
  });
};

beforeEach(() => {
  vi.resetAllMocks();
  // Already December 27 in Vietnam.
  vi.useFakeTimers({ now: new Date("2026-12-26T18:00:00.000Z"), toFake: ["Date"] });
  createExtraWork.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  role.isAdmin = true;
  query.members = members;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("creates an entry for today in Vietnam, with the salary of the member as rate", async () => {
  render(modal());
  pickMember("Minh");
  type("durationHours", "2.75");
  await save();
  expect(createExtraWork).toHaveBeenCalledExactlyOnceWith({
    memberId: "m2",
    storeId: "s1",
    date: "2026-12-27",
    durationHours: 2.75,
    workType: "overtime",
    description: "",
    hourlyRate: 30000.5,
    notes: "",
  });
  expect(enqueueSnackbar).toHaveBeenCalledWith("Extra work entry created successfully!", expect.objectContaining({ variant: "success" }));
  expect(onClose).toHaveBeenCalledOnce();
});

test("sends every field, a negative duration and a rate of 0", async () => {
  render(modal());
  type("storeId", "s2");
  pickMember("Minh");
  type("date", "2026-12-01");
  type("durationHours", "-1.5");
  type("workType", "event");
  type("hourlyRate", "0");
  type("description", " Catering ");
  type("notes", "Paid later");
  await save();
  expect(createExtraWork).toHaveBeenCalledExactlyOnceWith({
    memberId: "m2",
    storeId: "s2",
    date: "2026-12-01",
    durationHours: -1.5,
    workType: "event",
    description: " Catering ",
    hourlyRate: 0,
    notes: "Paid later",
  });
});

test("leaves the rate to the backend when it is empty", async () => {
  render(modal());
  pickMember("Lan");
  type("durationHours", "0");
  type("hourlyRate", "");
  await save();
  const [payload] = createExtraWork.mock.calls[0] as [{ durationHours: number; hourlyRate?: number }];
  expect(payload.durationHours).toBe(0);
  expect(payload.hourlyRate).toBeUndefined();
});

test("offers the active members of the store, without admins", () => {
  render(modal());
  expect(memberNames()).toEqual(["LanUser$25000/hr", "MinhUser$30000.5/hr", "NewUser$0/hr"]);
  type("storeId", "s2");
  expect(memberNames()).toEqual(["MinhUser$30000.5/hr"]);
});

test("an admin can choose every open store, a manager only the assigned ones", () => {
  const names = (): (string | null)[] => Array.from(input("storeId").querySelectorAll("option")).map((option) => option.value);
  render(modal());
  expect(names()).toEqual(["", "s1", "s2"]);
  cleanup();
  role.isAdmin = false;
  render(modal());
  expect(names()).toEqual(["", "s1"]);
});

test("a member and day that are given cannot be changed by accident", async () => {
  // Midnight UTC is still the same day in Vietnam.
  render(modal({ memberId: "m1", date: "2026-12-24T00:00:00.000Z" }));
  expect(memberInput().disabled).toBe(true);
  expect(memberInput().value).toBe("Lan ($25000/hr)");
  type("durationHours", "1");
  await save();
  expect(createExtraWork).toHaveBeenCalledWith(
    expect.objectContaining({ memberId: "m1", date: "2026-12-24", hourlyRate: 25000 })
  );
});

test("previews the duration and the payment", () => {
  render(modal());
  pickMember("Lan");
  type("durationHours", "-1.5");
  expect(screen.getByText(/-1\.50 hours/)).toBeTruthy();
  expect(screen.getByText(/\$-37500\.00/)).toBeTruthy();
  expect(screen.getByText(/Negative duration indicates/)).toBeTruthy();
});

test("does not save without a member or a duration", async () => {
  render(modal());
  await save();
  expect(createExtraWork).not.toHaveBeenCalled();
});

test("stays open when saving fails", async () => {
  createExtraWork.mockReturnValue({
    unwrap: () => Promise.reject({ status: 403, data: { message: "You can only manage your assigned store." } }),
  });
  render(modal());
  pickMember("Lan");
  type("durationHours", "1");
  await save();
  expect(enqueueSnackbar).toHaveBeenCalledWith("You can only manage your assigned store.", expect.objectContaining({ variant: "error" }));
  expect(onClose).not.toHaveBeenCalled();
});

// From here on: rules that the form did not have before.

test("another store drops a member who does not work there", async () => {
  render(modal());
  pickMember("Lan");
  type("durationHours", "1");
  type("storeId", "s2");
  await save();
  expect(screen.getByText("Select a member")).toBeTruthy();
  expect(createExtraWork).not.toHaveBeenCalled();
});

test("a member without a salary does not get the rate of the member before", () => {
  render(modal());
  pickMember("Lan");
  fireEvent.change(memberInput(), { target: { value: "" } });
  pickMember("New");
  expect(input("hourlyRate").value).toBe("");
});

test("fills in the rate of a given member when the members load, but keeps a typed one", async () => {
  query.members = [];
  const { rerender } = render(modal({ memberId: "m1" }));
  type("durationHours", "2");
  query.members = [...members];
  await act(async () => rerender(modal({ memberId: "m1" })));
  expect(input("hourlyRate").value).toBe("25000");
  expect(input("durationHours").value).toBe("2");

  type("hourlyRate", "28000");
  query.members = members.map((item) => ({ ...item, salary: 26000 }));
  await act(async () => rerender(modal({ memberId: "m1" })));
  expect(input("hourlyRate").value).toBe("28000");
});

test("keeps showing a given member in a store without that member", () => {
  render(modal({ memberId: "m1" }));
  type("storeId", "s2");
  expect(memberInput().value).toBe("Lan ($25000/hr)");
});

test("a rate that is typed first stays for a member without a salary", () => {
  render(modal());
  type("hourlyRate", "28000");
  pickMember("New");
  expect(input("hourlyRate").value).toBe("28000");
});

test("a rate that was changed after choosing a member stays as well", () => {
  render(modal());
  pickMember("Lan");
  type("hourlyRate", "28000");
  fireEvent.change(memberInput(), { target: { value: "" } });
  pickMember("New");
  expect(input("hourlyRate").value).toBe("28000");
});

test("the salary of the chosen member replaces a typed rate, as before", () => {
  render(modal());
  type("hourlyRate", "28000");
  pickMember("Lan");
  expect(input("hourlyRate").value).toBe("25000");
});
