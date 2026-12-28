// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import TicketModal from "./TicketModal";

const { createTicket, updateTicket, enqueueSnackbar } = vi.hoisted(() => ({
  createTicket: vi.fn(),
  updateTicket: vi.fn(),
  enqueueSnackbar: vi.fn(),
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/redux/api/endpoints", () => ({
  useCreateTicketMutation: () => [createTicket, { isLoading: false }],
  useUpdateTicketMutation: () => [updateTicket, { isLoading: false }],
}));

const members = [
  { _id: "m1", name: "Lan", role: "Staff", isActive: true },
  { _id: "m2", name: "Minh", role: "Staff", isActive: false },
];
const ticket = { _id: "ticket-1", member: { _id: "m1", name: "Lan" }, title: "Great service", score: 10, note: "Busy day" };
const onClose = vi.fn();

const TITLE = "e.g. Excellent customer service";
const NOTE = "Additional details…";

const type = (placeholder: string, value: string): void => {
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
};

const save = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

const openCreate = (): void => {
  render(<TicketModal isOpen onClose={onClose} ticket={null} members={members} />);
};

const openEdit = (): void => {
  render(<TicketModal isOpen onClose={onClose} ticket={ticket} members={members} />);
};

beforeEach(() => {
  vi.resetAllMocks();
  createTicket.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  updateTicket.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

afterEach(cleanup);

test("creates a ticket with trimmed text for an active member", async () => {
  openCreate();
  expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["Select a member…", "Lan (Staff)"]);
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "m1" } });
  type(TITLE, " Great service ");
  type("10", "5");
  type(NOTE, " Busy day ");
  await save("Create");

  expect(createTicket).toHaveBeenCalledExactlyOnceWith({
    memberId: "m1",
    title: "Great service",
    score: 5,
    note: "Busy day",
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Ticket created!", { variant: "success" });
  expect(onClose).toHaveBeenCalledOnce();
});

test("edits a ticket without its member, and clears the note", async () => {
  openEdit();
  expect(screen.queryByRole("combobox")).toBeNull();
  type(NOTE, "");
  await save("Update");
  expect(updateTicket).toHaveBeenCalledExactlyOnceWith({
    ticketId: "ticket-1",
    title: "Great service",
    score: 10,
    note: "",
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Ticket updated!", { variant: "success" });
});

test("shows each broken rule at its field", async () => {
  openCreate();
  await save("Create");
  for (const message of ["Please select a member", "Title is required", "Score must be a whole number ≥ 1"]) {
    expect(screen.getByText(message)).toBeTruthy();
  }
  expect(createTicket).not.toHaveBeenCalled();
});

test("keeps the form open when saving fails", async () => {
  updateTicket.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Access denied." } }) });
  openEdit();
  await save("Update");
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Access denied.", { variant: "error" });
  expect(screen.getByRole("alert").textContent).toBe("Access denied.");
  expect(onClose).not.toHaveBeenCalled();
});
