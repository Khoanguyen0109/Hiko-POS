import { expect, test } from "vitest";
import { passwordSchema } from "./passwordSchema";

const errorsOf = (currentPassword: string, newPassword: string, confirmPassword: string): string[] =>
  (passwordSchema.safeParse({ currentPassword, newPassword, confirmPassword }).error?.issues ?? []).map(
    ({ path, message }) => `${path.join(".")}: ${message}`
  );

test("keeps spaces in a password", () => {
  const values = { currentPassword: " old ", newPassword: " secret ", confirmPassword: " secret " };
  expect(passwordSchema.parse(values)).toEqual(values);
});

test("has one error for each field", () => {
  expect(errorsOf("", "", "")).toEqual([
    "currentPassword: Current password is required",
    "newPassword: New password is required",
    "confirmPassword: Please confirm your new password",
  ]);
  expect(errorsOf("old", "short", "other")).toEqual([
    "newPassword: New password must be at least 6 characters long",
    "confirmPassword: Passwords do not match",
  ]);
  expect(errorsOf("old", "secret1", "secret1 ")).toEqual(["confirmPassword: Passwords do not match"]);
});
