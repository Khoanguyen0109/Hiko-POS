// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { makePartial } from "@/shared/ui/form/partialInput.testUtils";
import TrainingAssignmentEditor from "./TrainingAssignmentEditor";

const { updateAssignment, enqueueSnackbar, team } = vi.hoisted(() => ({
  updateAssignment: vi.fn(),
  enqueueSnackbar: vi.fn(),
  team: [
    { user: { _id: "u1", name: "Lan" }, storeRole: "Staff" },
    { user: { _id: "u2", name: "Minh" }, storeRole: "Manager" },
    { user: { _id: "u3", name: "Hoa" }, storeRole: "Staff" },
  ],
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/redux/api/endpoints", () => ({
  useGetTeamTrainingQuery: () => ({ data: team, isLoading: false }),
  useUpdateTrainingAssignmentMutation: () => [updateAssignment, { isLoading: false }],
}));

const detail = { user: { _id: "u1" }, startDate: "2026-12-01", buddies: [{ _id: "u2", name: "Minh" }] };
const date = (): HTMLInputElement => screen.getByLabelText("Start date");
const saveButton = (): HTMLButtonElement => screen.getByRole("button", { name: "Save" });
const click = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

beforeEach(() => {
  vi.resetAllMocks();
  updateAssignment.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

afterEach(cleanup);

test("saves another start date with the same buddies", async () => {
  render(<TrainingAssignmentEditor detail={detail} />);
  expect(date().value).toBe("2026-12-01");
  expect(saveButton().disabled).toBe(true);
  fireEvent.change(date(), { target: { value: "2026-12-05" } });
  await click("Save");
  expect(updateAssignment).toHaveBeenCalledExactlyOnceWith({ userId: "u1", startDate: "2026-12-05", buddyIds: ["u2"] });
  expect(enqueueSnackbar).toHaveBeenCalledWith(
    "Training assignment saved",
    expect.objectContaining({ variant: "success" })
  );
});

test("clears the start date on purpose", async () => {
  render(<TrainingAssignmentEditor detail={detail} />);
  await click("Clear");
  expect(date().value).toBe("");
  expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  await click("Save");
  expect(updateAssignment).toHaveBeenCalledExactlyOnceWith({ userId: "u1", startDate: null, buddyIds: ["u2"] });
});

test("removes and adds buddies, but not the member", async () => {
  render(<TrainingAssignmentEditor detail={detail} />);
  await click("Remove Minh");
  expect(screen.getByText("No buddy yet")).toBeTruthy();
  fireEvent.focus(screen.getByPlaceholderText("Add a buddy..."));
  expect(screen.queryByText("Lan")).toBeNull();
  fireEvent.mouseDown(screen.getByText("Hoa"));
  expect(screen.getByRole("button", { name: "Remove Hoa" })).toBeTruthy();
  await click("Save");
  expect(updateAssignment).toHaveBeenCalledExactlyOnceWith({
    userId: "u1",
    startDate: "2026-12-01",
    buddyIds: ["u3"],
  });
});

test("has nothing to save once a change is undone", async () => {
  render(<TrainingAssignmentEditor detail={{ user: { _id: "u1" } }} />);
  fireEvent.change(date(), { target: { value: "2026-12-05" } });
  expect(saveButton().disabled).toBe(false);
  await click("Clear");
  expect(saveButton().disabled).toBe(true);
});

test("keeps the changes when saving fails", async () => {
  updateAssignment.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Member not found" } }) });
  render(<TrainingAssignmentEditor detail={detail} />);
  fireEvent.change(date(), { target: { value: "2026-12-05" } });
  await click("Save");
  expect(enqueueSnackbar).toHaveBeenCalledWith("Member not found", expect.objectContaining({ variant: "error" }));
  expect(date().value).toBe("2026-12-05");
});

// From here on: rules that the form did not have before.

test("refuses a start date that is only partly typed", async () => {
  render(<TrainingAssignmentEditor detail={detail} />);
  const partial = makePartial(date());
  await click("Save");
  expect(updateAssignment).not.toHaveBeenCalled();
  expect(screen.getByText("Enter a valid date")).toBeTruthy();
  expect(partial.isPartial()).toBe(true);

  await act(async () => partial.complete("2026-12-05"));
  await click("Save");
  expect(updateAssignment).toHaveBeenCalledExactlyOnceWith({ userId: "u1", startDate: "2026-12-05", buddyIds: ["u2"] });
});

test("a partly typed date can be cleared", async () => {
  render(<TrainingAssignmentEditor detail={detail} />);
  makePartial(date());
  await click("Clear");
  await click("Save");
  expect(updateAssignment).toHaveBeenCalledExactlyOnceWith({ userId: "u1", startDate: null, buddyIds: ["u2"] });
});
