import { describe, expect, test } from "vitest";
import {
  STORE_ROLE,
  STORE_ROLE_LABEL,
  USER_ROLE,
  USER_ROLE_LABEL,
  canManageStore,
  canManageTickets,
  isAdminRole,
} from "@/constants/roles";

const NO_ROLE = ["", null, undefined] as const;

describe("role values", () => {
  test("match the values the backend stores", () => {
    expect(USER_ROLE).toEqual({ ADMIN: "Admin", STORE_MANAGER: "Store manager", USER: "User" });
    expect(STORE_ROLE).toEqual({ OWNER: "Owner", MANAGER: "Manager", STAFF: "Staff" });
  });

  test("have the labels the app already shows", () => {
    expect(USER_ROLE_LABEL).toEqual({
      Admin: "Admin",
      "Store manager": "Store manager",
      User: "User",
    });
    expect(STORE_ROLE_LABEL).toEqual({ Owner: "Owner", Manager: "Manager", Staff: "Staff" });
  });
});

describe("isAdminRole", () => {
  test("accepts only the organisation admin", () => {
    expect(isAdminRole(USER_ROLE.ADMIN)).toBe(true);
    expect(isAdminRole(USER_ROLE.STORE_MANAGER)).toBe(false);
    expect(isAdminRole(USER_ROLE.USER)).toBe(false);
  });

  test.each(NO_ROLE)("rejects a missing role (%j)", (role) => {
    expect(isAdminRole(role)).toBe(false);
  });
});

describe("canManageStore", () => {
  test("accepts admins and store managers", () => {
    expect(canManageStore(USER_ROLE.ADMIN)).toBe(true);
    expect(canManageStore(USER_ROLE.STORE_MANAGER)).toBe(true);
    expect(canManageStore(USER_ROLE.USER)).toBe(false);
  });

  test.each(NO_ROLE)("rejects a missing role (%j)", (role) => {
    expect(canManageStore(role)).toBe(false);
  });
});

describe("canManageTickets", () => {
  const storeRoles = [...Object.values(STORE_ROLE), ...NO_ROLE];

  test.each(storeRoles)("accepts admins and store managers with store role %j", (storeRole) => {
    expect(canManageTickets(USER_ROLE.ADMIN, storeRole)).toBe(true);
    expect(canManageTickets(USER_ROLE.STORE_MANAGER, storeRole)).toBe(true);
  });

  test.each([USER_ROLE.USER, ...NO_ROLE])("leaves role %j to the store role", (role) => {
    expect(canManageTickets(role, STORE_ROLE.OWNER)).toBe(true);
    expect(canManageTickets(role, STORE_ROLE.MANAGER)).toBe(true);
    expect(canManageTickets(role, STORE_ROLE.STAFF)).toBe(false);
    for (const storeRole of NO_ROLE) {
      expect(canManageTickets(role, storeRole)).toBe(false);
    }
  });
});
