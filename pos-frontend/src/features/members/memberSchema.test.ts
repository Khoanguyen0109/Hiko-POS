import { expect, test } from "vitest";
import type { Member } from "@/types/member";
import { memberSchemas, toCreatePayload, toFormValues, toUpdatePayload } from "./memberSchema";
import type { MemberFormInput } from "./memberSchema";

const member: Member = {
  _id: "m1",
  name: "Lan",
  email: "lan@example.com",
  phone: "0900000001",
  role: "Store manager",
  salary: 5000000,
  isActive: true,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};
const newMember: MemberFormInput = { ...toFormValues(member), password: "secret" };

const errors = (changes: Partial<MemberFormInput>, mode: "create" | "edit" = "create"): unknown[] =>
  memberSchemas[mode]
    .safeParse({ ...newMember, ...changes })
    .error?.issues.map(({ path, message }) => [path[0], message]) ?? [];

const update = (changes: Partial<MemberFormInput>, saved = member): unknown =>
  toUpdatePayload(memberSchemas.edit.parse({ ...toFormValues(saved), ...changes }), saved);

test("a new member needs a name, phone, password and role, but no email", () => {
  expect(errors({ ...toFormValues(null), role: "" })).toEqual([
    ["name", "Name is required"],
    ["phone", "Phone number is required"],
    ["role", "Role is required"],
    ["password", "Password is required"],
  ]);
  expect(errors({ email: "" })).toEqual([]);
});

test("applies the limits of each field", () => {
  expect(errors({ name: " L " })).toEqual([["name", "Name must be at least 2 characters long"]]);
  expect(errors({ email: "lan@example" })).toEqual([["email", "Please enter a valid email address"]]);
  expect(errors({ email: "lan@example.com, minh@example.com" })).toEqual([
    ["email", "Please enter a valid email address"],
  ]);
  expect(errors({ email: " lan@example.com " })).toEqual([]);
  expect(errors({ phone: "090000000" })).toEqual([["phone", "Please enter a valid phone number (exactly 10 digits)"]]);
  expect(errors({ phone: "0900 000 001" })).toEqual([]);
  expect(errors({ password: "      " })).toEqual([["password", "Password is required"]]);
  expect(errors({ password: "12345" })).toEqual([["password", "Password must be at least 6 characters long"]]);
  expect(errors({ salary: "-1" })).toEqual([["salary", "Salary cannot be negative"]]);
  expect(errors({ salary: "10.555" })).toEqual([["salary", "Salary can have at most 2 decimals"]]);
  expect(errors({ salary: "123456789.29" })).toEqual([]);
});

test("editing needs no password, and accepts a role that is no longer offered", () => {
  expect(errors({ password: "", role: "Waiter" }, "edit")).toEqual([]);
});

test("a create leaves an empty email out, and saves an empty salary as 0", () => {
  const values = memberSchemas.create.parse({ ...newMember, email: " ", salary: "" });
  expect(toCreatePayload(values)).toEqual({
    name: "Lan",
    phone: "0900000001",
    password: "secret",
    role: "Store manager",
    salary: 0,
  });
});

test("an update sends only changes, and clears the email and salary", () => {
  expect(update({})).toEqual({});
  expect(update({ phone: "0900000002", role: "User" })).toEqual({ phone: "0900000002", role: "User" });
  expect(update({ email: "", salary: "" })).toEqual({ email: "", salary: 0 });
  expect(update({}, { ...member, email: undefined })).toEqual({});
});
