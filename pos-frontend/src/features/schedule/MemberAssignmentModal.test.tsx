// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps, ReactElement } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import MemberAssignmentModal from "./MemberAssignmentModal";

const { batchAssign, createSchedule, checkConflicts, enqueueSnackbar, members } = vi.hoisted(() => ({
  batchAssign: vi.fn(),
  createSchedule: vi.fn(),
  checkConflicts: vi.fn(),
  enqueueSnackbar: vi.fn(),
  members: [
    { _id: "m1", name: "Lan", email: "lan@hiko.vn", isActive: true, assignedStores: [{ _id: "s1", isActive: true }] },
    { _id: "m2", name: "Minh", phone: "0901", isActive: true, assignedStores: [{ _id: "s1", isActive: true }] },
    { _id: "m3", name: "Elsewhere", isActive: true, assignedStores: [{ _id: "s2", isActive: true }] },
    { _id: "m4", name: "Free", isActive: true, assignedStores: [] },
    { _id: "m5", name: "Gone", isActive: false, assignedStores: [{ _id: "s1", isActive: true }] },
  ],
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("react-redux", () => ({
  useDispatch: vi.fn(),
  useSelector: (select: (state: unknown) => unknown) =>
    select({ store: { activeStore: { _id: "s1", name: "Hiko 1" }, stores: [] } }),
}));
vi.mock("@/redux/api/endpoints", () => {
  const membersQuery = { data: members, isLoading: false };
  return {
    useGetAllMembersQuery: () => membersQuery,
    useBatchAssignMembersMutation: () => [batchAssign, { isLoading: false }],
    useCreateScheduleMutation: () => [createSchedule, { isLoading: false }],
    useCheckScheduleConflictsMutation: () => [checkConflicts],
  };
});

const template = { _id: "t1", name: "Morning", startTime: "07:00", endTime: "12:00" };
const schedule = {
  _id: "p1",
  date: "2026-12-27T00:00:00.000Z",
  assignedMembers: [{ member: { _id: "m1", name: "Lan" }, status: "scheduled" }],
};
const onClose = vi.fn();
const onLogExtraWork = vi.fn();
const modal = (props: Partial<ComponentProps<typeof MemberAssignmentModal>> = {}): ReactElement => (
  <MemberAssignmentModal
    isOpen
    onClose={onClose}
    schedule={schedule as never}
    shiftTemplate={template as never}
    onLogExtraWork={onLogExtraWork}
    {...props}
  />
);
const open = async (props: Parameters<typeof modal>[0] = {}): Promise<ReturnType<typeof render>> => {
  const view = render(modal(props));
  await act(async () => undefined);
  return view;
};
const card = (name: string): HTMLButtonElement => {
  const button = screen.getByText(name).closest("button");
  if (!button) throw new Error(`No card of ${name}`);
  return button;
};
const names = (): string[] => members.map(({ name }) => name).filter((name) => screen.queryByText(name));
const search = (): HTMLElement => screen.getByPlaceholderText("Search members by name or email...");
const save = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
  });
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: new Date("2026-12-26T03:00:00.000Z"), toFake: ["Date"] });
  for (const mutation of [batchAssign, createSchedule]) mutation.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  checkConflicts.mockReturnValue({ unwrap: () => Promise.resolve([]) });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("offers active members of the store, and those without any store", async () => {
  await open();
  expect(names()).toEqual(["Lan", "Minh", "Free"]);
  fireEvent.change(search(), { target: { value: "LAN@" } });
  expect(names()).toEqual(["Lan"]);
});

test("saves the whole selection of a planned shift", async () => {
  await open();
  expect(screen.getByText("1 member selected")).toBeTruthy();
  fireEvent.click(card("Minh"));
  expect(screen.getByText("2 members selected")).toBeTruthy();
  expect(screen.getByText("Unsaved changes")).toBeTruthy();
  await save();
  expect(batchAssign).toHaveBeenCalledExactlyOnceWith({ scheduleId: "p1", memberIds: ["m1", "m2"], storeId: "s1" });
  expect(enqueueSnackbar).toHaveBeenCalledWith("Member assignments updated", expect.objectContaining({ variant: "success" }));
  expect(onClose).toHaveBeenCalledOnce();
});

test("can remove everyone", async () => {
  await open();
  fireEvent.click(card("Lan"));
  await save();
  expect(batchAssign).toHaveBeenCalledExactlyOnceWith({ scheduleId: "p1", memberIds: [], storeId: "s1" });
});

test("plans a new shift in the store of the grid", async () => {
  createSchedule.mockReturnValue({ unwrap: () => Promise.resolve({ _id: "p2", assignedMembers: [{ member: "m3" }] }) });
  // Already December 28 in Vietnam.
  await open({
    schedule: { date: "2026-12-27T18:00:00.000Z", assignedMembers: [] } as never,
    store: { _id: "s2", name: "Hiko 2" } as never,
  });
  fireEvent.click(card("Elsewhere"));
  await save();
  expect(createSchedule).toHaveBeenCalledExactlyOnceWith({
    date: "2026-12-28",
    shiftTemplateId: "t1",
    memberIds: ["m3"],
    year: 2026,
    weekNumber: 53,
    storeId: "s2",
  });
});

test("only closes when nothing changed", async () => {
  await open();
  fireEvent.click(card("Minh"));
  fireEvent.click(card("Minh"));
  await save();
  expect(batchAssign).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalledOnce();
});

test("blocks and deselects a member with a shift elsewhere", async () => {
  checkConflicts.mockReturnValue({
    unwrap: () =>
      Promise.resolve([{ memberId: "m1", conflictStore: "Hiko 2", conflictShift: "Day", conflictTime: "08:00 - 16:00" }]),
  });
  await open();
  expect(checkConflicts).toHaveBeenCalledExactlyOnceWith({
    memberIds: ["m1", "m2", "m3", "m4"],
    date: schedule.date,
    shiftTemplateId: "t1",
    excludeScheduleId: "p1",
  });
  expect(card("Lan").disabled).toBe(true);
  expect(screen.getByText("0 members selected")).toBeTruthy();
});

test("cannot change a shift that has ended", async () => {
  vi.setSystemTime(new Date("2026-12-27T06:00:00.000Z"));
  await open();
  expect(screen.getByText(/This shift has ended/)).toBeTruthy();
  expect(card("Minh").disabled).toBe(true);
  await save();
  expect(batchAssign).not.toHaveBeenCalled();
});

test("logs extra work for the first selected member", async () => {
  await open();
  fireEvent.click(screen.getByRole("button", { name: "Log Extra Work" }));
  expect(onClose).toHaveBeenCalledOnce();
  expect(onLogExtraWork).toHaveBeenCalledExactlyOnceWith(schedule.date, "m1");
});

test("warns about a conflict that the server found, and stays open", async () => {
  batchAssign.mockReturnValue({
    unwrap: () => Promise.reject({ status: 409, data: { message: "Schedule conflict detected for one or more members" } }),
  });
  await open();
  fireEvent.click(card("Minh"));
  await save();
  expect(enqueueSnackbar).toHaveBeenCalledWith(
    "Schedule conflict detected for one or more members",
    expect.objectContaining({ variant: "warning" })
  );
  expect(onClose).not.toHaveBeenCalled();
});

test("starts from the saved members each time it opens", async () => {
  const { rerender } = await open();
  fireEvent.click(card("Minh"));
  await act(async () => rerender(modal({ isOpen: false })));
  await act(async () => rerender(modal()));
  expect(screen.getByText("1 member selected")).toBeTruthy();
});

test("does not save with Enter in the search", async () => {
  await open();
  fireEvent.click(card("Minh"));
  expect(fireEvent.keyDown(search(), { key: "Enter" })).toBe(false);
});
