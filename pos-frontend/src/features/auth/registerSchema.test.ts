import { expect, test } from "vitest";
import { REGISTER_DEFAULTS, registerSchema, toPayload } from "./registerSchema";
import type { RegisterFormInput } from "./registerSchema";

const values: RegisterFormInput = {
  name: "Lan",
  email: "lan@example.com",
  phone: "0900000000",
  password: "secret",
};

const errors = (changes: Partial<RegisterFormInput>): unknown[] =>
  registerSchema.safeParse({ ...values, ...changes }).error?.issues.map(({ path, message }) => [path[0], message]) ?? [];

test("signs up with the role User", () => {
  expect(toPayload(registerSchema.parse(values))).toEqual({ ...values, role: "User" });
});

test.each(["", "  "])("leaves an empty email ('%s') out", (email) => {
  expect(toPayload(registerSchema.parse({ ...values, email }))).toEqual({
    name: "Lan",
    phone: "0900000000",
    password: "secret",
    role: "User",
  });
});

test("everything but the email is required", () => {
  expect(errors(REGISTER_DEFAULTS)).toEqual([
    ["name", "Name is required"],
    ["phone", "Phone number is required"],
    ["password", "Password is required"],
    ["password", "Password must be at least 6 characters"],
  ]);
});

test("applies the limits of the backend", () => {
  expect(errors({ name: " L " })).toEqual([["name", "Name must be at least 2 characters"]]);
  expect(errors({ name: "L".repeat(100) })).toEqual([]);
  expect(errors({ name: "L".repeat(101) })).toEqual([["name", "Name must not exceed 100 characters"]]);
  expect(errors({ phone: "090000000" })).toEqual([["phone", "Phone number must be exactly 10 digits"]]);
  expect(errors({ password: "12345" })).toEqual([["password", "Password must be at least 6 characters"]]);
  expect(errors({ email: "lan@example" })).toEqual([["email", "Invalid email address"]]);
});
