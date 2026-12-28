import { describe, expect, test } from "@jest/globals";
import { registerSchema } from "../validators/userValidator.js";

const payload = { name: "Linh", phone: "0912345678", password: "secret1" };

describe("registerSchema", () => {
  test("accepts the User role", () => {
    expect(registerSchema.safeParse({ ...payload, role: "User" }).success).toBe(true);
  });

  test.each(["Admin", "Store manager", "Waiter"])("rejects the %s role", (role) => {
    expect(registerSchema.safeParse({ ...payload, role }).success).toBe(false);
  });
});
