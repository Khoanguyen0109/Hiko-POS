// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import AccountSettings from "./AccountSettings";

const { changePassword, resetMutation, enqueueSnackbar } = vi.hoisted(() => ({
  changePassword: vi.fn(),
  resetMutation: vi.fn(),
  enqueueSnackbar: vi.fn(),
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("react-redux", () => ({ useDispatch: () => vi.fn(), useSelector: vi.fn() }));
vi.mock("react-router-dom", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/https/salaryApi", () => ({ getMonthlySalary: () => Promise.resolve({ data: { data: null } }) }));
vi.mock("@/https/ticketApi", () => ({ getMyTickets: () => Promise.resolve({ data: { data: null } }) }));
vi.mock("@/redux/api/endpoints", () => {
  const profile = { _id: "u1", name: "Lan", phone: "0900000001", role: "User" };
  return {
    useGetOwnProfileQuery: () => ({ data: profile, isLoading: false }),
    useUpdateOwnProfileMutation: () => [vi.fn(), { isLoading: false }],
    useChangePasswordMutation: () => [changePassword, { isLoading: false, reset: resetMutation }],
  };
});

const NAMES = ["currentPassword", "newPassword", "confirmPassword"];
const field = (name: string): HTMLInputElement => {
  const input = document.querySelector<HTMLInputElement>(`input[name="${name}"]`);
  if (!input) throw new Error(`No field ${name}`);
  return input;
};
const values = (): string[] => NAMES.map((name) => field(name).value);
const fill = (...passwords: string[]): void => {
  passwords.forEach((value, index) => fireEvent.change(field(NAMES[index]), { target: { value } }));
};
const submit = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Change Password" }));
  });
};

beforeEach(async () => {
  vi.resetAllMocks();
  changePassword.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  render(<AccountSettings />);
  await act(async () => undefined);
});

afterEach(cleanup);

test("changes the password as typed, and empties the fields", async () => {
  expect(values()).toEqual(["", "", ""]);
  fill(" old 1", " new pass ", " new pass ");
  await submit();
  expect(changePassword).toHaveBeenCalledExactlyOnceWith({ currentPassword: " old 1", newPassword: " new pass " });
  expect(enqueueSnackbar).toHaveBeenCalledWith(
    "Password changed successfully!",
    expect.objectContaining({ variant: "success" })
  );
  expect(values()).toEqual(["", "", ""]);
});

test.each([
  [["", "secret1", "secret1"], "Current password is required"],
  [["old", "      ", "      "], "New password is required"],
  [["old", "short", "short"], "New password must be at least 6 characters long"],
  [["old", "secret1", ""], "Please confirm your new password"],
  [["old", "secret1", "secret2"], "Passwords do not match"],
])("refuses %j", async (passwords, message) => {
  fill(...passwords);
  await submit();
  expect(screen.getByText(message)).toBeTruthy();
  expect(changePassword).not.toHaveBeenCalled();
});

test("keeps the fields when the current password is wrong", async () => {
  changePassword.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Current password is incorrect!" } }) });
  fill("wrong", "secret1", "secret1");
  await submit();
  expect(enqueueSnackbar).toHaveBeenCalledWith(
    "Current password is incorrect!",
    expect.objectContaining({ variant: "error" })
  );
  expect(values()).toEqual(["wrong", "secret1", "secret1"]);
});

test("shows and hides one password at a time", () => {
  const toggle = field("newPassword").parentElement?.querySelector("button") as HTMLElement;
  expect(NAMES.map((name) => field(name).type)).toEqual(["password", "password", "password"]);
  fireEvent.click(toggle);
  expect(NAMES.map((name) => field(name).type)).toEqual(["password", "text", "password"]);
  fireEvent.click(toggle);
  expect(field("newPassword").type).toBe("password");
});

// From here on: rules that the form did not have before.

test.each([true, false])("makes the hook forget the passwords after the request (success: %j)", async (isSuccess) => {
  changePassword.mockReturnValue({ unwrap: () => (isSuccess ? Promise.resolve({}) : Promise.reject({ data: {} })) });
  fill("old", "secret1", "secret1");
  await submit();
  expect(resetMutation).toHaveBeenCalledOnce();
});

test("a double tap changes the password once", async () => {
  fill("old", "secret1", "secret1");
  const button = screen.getByRole("button", { name: "Change Password" });
  await act(async () => {
    fireEvent.click(button);
    fireEvent.click(button);
  });
  expect(changePassword).toHaveBeenCalledOnce();
});

test("the mismatch goes away when the new password is corrected", async () => {
  fill("old", "secret2", "secret1");
  await submit();
  expect(screen.getByText("Passwords do not match")).toBeTruthy();
  await act(async () => fill("old", "secret1"));
  expect(screen.queryByText("Passwords do not match")).toBeNull();
});
