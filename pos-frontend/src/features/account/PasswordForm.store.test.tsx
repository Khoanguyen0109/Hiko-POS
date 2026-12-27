// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, expect, test, vi } from "vitest";
import store from "@/redux/store";
import { PasswordForm } from "./PasswordForm";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
vi.mock("@/https/axiosWrapper", () => ({ axiosWrapper: request }));

afterEach(cleanup);

test("the real store never holds a password", async () => {
  let finish = (): void => undefined;
  request.mockReturnValue(new Promise((resolve) => (finish = () => resolve({ data: { success: true } }))));
  render(
    <Provider store={store}>
      <PasswordForm />
    </Provider>
  );
  fireEvent.change(screen.getByPlaceholderText("Enter current password"), { target: { value: "old-secret" } });
  fireEvent.change(screen.getByPlaceholderText(/^Enter new password/), { target: { value: "new-secret" } });
  fireEvent.change(screen.getByPlaceholderText("Confirm new password"), { target: { value: "new-secret" } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Change Password" }));
  });
  expect(request).toHaveBeenCalledOnce();
  expect(JSON.stringify(store.getState())).not.toContain("-secret");
  await act(async () => finish());
  expect(JSON.stringify(store.getState())).not.toContain("-secret");
});
