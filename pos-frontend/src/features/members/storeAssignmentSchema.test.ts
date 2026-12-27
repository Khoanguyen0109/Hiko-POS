import { expect, test } from "vitest";
import type { AssignedStore, Member } from "@/types/member";
import { storeAssignmentSchema, toFormValues, toPayload, toggleStore } from "./storeAssignmentSchema";

const store = (_id: string, changes: Partial<AssignedStore> = {}): AssignedStore => ({
  _id,
  name: _id,
  code: _id,
  storeRole: "Manager",
  isActive: true,
  ...changes,
});

const member = (assignedStores?: AssignedStore[]): Member => ({
  _id: "m1",
  name: "Lan",
  phone: "0900000001",
  role: "User",
  salary: 0,
  isActive: true,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  assignedStores,
});

test("active assignments go through the form unchanged, and ended ones are left out", () => {
  const values = storeAssignmentSchema.parse(
    toFormValues(member([store("s1"), store("s2", { isActive: false }), store("s3", { storeRole: "Owner" })]))
  );
  expect(toPayload(values)).toEqual([
    { storeId: "s1", role: "Manager" },
    { storeId: "s3", role: "Owner" },
  ]);
});

test("a member without stores gives an empty list", () => {
  expect(toPayload(storeAssignmentSchema.parse(toFormValues(member())))).toEqual([]);
});

test("toggling adds a store as staff, and removes it again", () => {
  const added = toggleStore({ s1: "Owner" }, "s2");
  expect(added).toEqual({ s1: "Owner", s2: "Staff" });
  expect(toggleStore(added, "s1")).toEqual({ s2: "Staff" });
});

test("only knows the roles of a store", () => {
  expect(storeAssignmentSchema.safeParse({ roles: { s1: "Admin" } }).success).toBe(false);
});
