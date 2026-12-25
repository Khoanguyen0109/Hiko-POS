// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import AccountSettings from "./AccountSettings";

const { updateProfile, dispatch, query, enqueueSnackbar } = vi.hoisted(() => ({
  updateProfile: vi.fn(),
  dispatch: vi.fn(),
  query: { profile: {} as object },
  enqueueSnackbar: vi.fn(),
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("react-redux", () => ({ useDispatch: () => dispatch, useSelector: vi.fn() }));
vi.mock("react-router-dom", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/https/salaryApi", () => ({ getMonthlySalary: () => Promise.resolve({ data: { data: null } }) }));
vi.mock("@/https/ticketApi", () => ({ getMyTickets: () => Promise.resolve({ data: { data: null } }) }));
vi.mock("@/redux/api/endpoints", () => ({
  useGetOwnProfileQuery: () => ({ data: query.profile, isLoading: false }),
  useUpdateOwnProfileMutation: () => [updateProfile, { isLoading: false }],
  useChangePasswordMutation: () => [vi.fn(), { isLoading: false, reset: vi.fn() }],
}));

const profile = { _id: "u1", name: "Lan", email: "lan@hiko.vn", phone: "0900000001", role: "User" };

const field = (name: string): HTMLInputElement => {
  const input = document.querySelector<HTMLInputElement>(`input[name="${name}"]`);
  if (!input) throw new Error(`No field ${name}`);
  return input;
};
const type = (name: string, value: string): void => {
  fireEvent.change(field(name), { target: { value } });
};
const click = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};
const open = async (): Promise<ReturnType<typeof render>> => {
  const view = render(<AccountSettings />);
  await act(async () => undefined);
  return view;
};

beforeEach(() => {
  vi.resetAllMocks();
  query.profile = profile;
  updateProfile.mockImplementation((changes: object) => ({ unwrap: () => Promise.resolve({ ...profile, ...changes }) }));
});

afterEach(cleanup);

test("shows the profile, and opens it for editing", async () => {
  await open();
  expect(["name", "email", "phone"].map((name) => field(name).value)).toEqual(["Lan", "lan@hiko.vn", "0900000001"]);
  expect(screen.getByDisplayValue<HTMLInputElement>("User").disabled).toBe(true);
  expect(field("name").disabled).toBe(true);
  expect(screen.queryByRole("button", { name: "Save Changes" })).toBeNull();
  await click("Edit Profile");
  expect(field("name").disabled).toBe(false);
});

test("sends only what changed, as typed", async () => {
  await open();
  await click("Edit Profile");
  // The backend removes the spaces.
  type("phone", " 0900 000 002 ");
  await click("Save Changes");
  expect(updateProfile).toHaveBeenCalledExactlyOnceWith({ phone: " 0900 000 002 " });
  expect(enqueueSnackbar).toHaveBeenCalledWith(
    "Profile updated successfully!",
    expect.objectContaining({ variant: "success" })
  );
  expect(field("phone").disabled).toBe(true);
});

test("can clear the email", async () => {
  await open();
  await click("Edit Profile");
  type("email", "");
  await click("Save Changes");
  expect(updateProfile).toHaveBeenCalledExactlyOnceWith({ email: "" });
});

test("sends nothing without a change", async () => {
  await open();
  await click("Edit Profile");
  await click("Save Changes");
  expect(updateProfile).not.toHaveBeenCalled();
  expect(enqueueSnackbar).toHaveBeenCalledWith("No changes detected", expect.anything());
});

test.each([
  ["name", " ", "Name is required"],
  ["name", " L ", "Name must be at least 2 characters long"],
  ["email", "lan@hiko", "Please enter a valid email address"],
  ["phone", " ", "Phone number is required"],
  ["phone", "090000001", "Please enter a valid phone number (exactly 10 digits)"],
])("refuses the %s %j", async (name, value, message) => {
  await open();
  await click("Edit Profile");
  type(name, value);
  await click("Save Changes");
  expect(screen.getByText(message)).toBeTruthy();
  expect(updateProfile).not.toHaveBeenCalled();
});

test("cancelling brings back the saved profile and removes the errors", async () => {
  await open();
  await click("Edit Profile");
  type("name", "");
  await click("Save Changes");
  await click("Cancel");
  expect(field("name").value).toBe("Lan");
  expect(field("name").disabled).toBe(true);
  expect(screen.queryByText("Name is required")).toBeNull();
});

test("stays in edit mode when saving fails", async () => {
  updateProfile.mockReturnValue({
    unwrap: () => Promise.reject({ data: { message: "Phone number already in use by another user!" } }),
  });
  await open();
  await click("Edit Profile");
  type("phone", "0900000002");
  await click("Save Changes");
  expect(enqueueSnackbar).toHaveBeenCalledWith(
    "Phone number already in use by another user!",
    expect.objectContaining({ variant: "error" })
  );
  expect(field("phone").value).toBe("0900000002");
  expect(field("phone").disabled).toBe(false);
});

// From here on: rules that the form did not have before.

test("updates the user of the session, and shows the profile as saved", async () => {
  const updated = { ...profile, name: "Lan Anh", phone: "0900000002" };
  updateProfile.mockReturnValue({ unwrap: () => Promise.resolve(updated) });
  await open();
  await click("Edit Profile");
  type("name", " Lan Anh ");
  type("phone", "0900 000 002");
  await click("Save Changes");
  expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "user/setUser", payload: updated });
  expect(field("name").value).toBe("Lan Anh");
  expect(field("phone").value).toBe("0900000002");
});

test("a member without an email has nothing to save", async () => {
  query.profile = { ...profile, email: undefined };
  await open();
  await click("Edit Profile");
  await click("Save Changes");
  expect(updateProfile).not.toHaveBeenCalled();
});

test("a refetch keeps what is being typed", async () => {
  const { rerender } = await open();
  await click("Edit Profile");
  type("name", "Lan Anh");
  query.profile = { ...profile, phone: "0900000009" };
  await act(async () => rerender(<AccountSettings />));
  expect(field("name").value).toBe("Lan Anh");
  expect(field("phone").value).toBe("0900000009");
});
