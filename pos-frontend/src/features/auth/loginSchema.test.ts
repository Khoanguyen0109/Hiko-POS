import { expect, test } from "vitest";
import { LOGIN_DEFAULTS, loginSchema } from "./loginSchema";

const credentials = { phone: "0900000000", password: "secret" };

const errors = (values: typeof credentials): unknown[] =>
  loginSchema.safeParse(values).error?.issues.map(({ path, message }) => [path[0], message]) ?? [];

test("credentials go through the form unchanged", () => {
  expect(loginSchema.parse(credentials)).toEqual(credentials);
  expect(loginSchema.parse({ ...credentials, phone: " 0900000000 " }).phone).toBe(" 0900000000 ");
});

test("both fields are required", () => {
  expect(errors(LOGIN_DEFAULTS)).toEqual([
    ["phone", "Phone number is required"],
    ["password", "Password is required"],
  ]);
});

test.each(["090000000", "09000000000", "0900 000 000", "+8490000000"])("the backend refuses the phone %s too", (phone) => {
  expect(errors({ ...credentials, phone })).toEqual([["phone", "Phone number must be exactly 10 digits"]]);
});

test.each(["a", "   "])("an old password such as '%s' still works", (password) => {
  expect(errors({ ...credentials, password })).toEqual([]);
});
