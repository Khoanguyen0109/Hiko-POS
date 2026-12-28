import { expect, test } from "vitest";
import { profileSchema, toFormValues, toPayload } from "./profileSchema";

const profile = { name: "Lan", email: "lan@hiko.vn", phone: "0900000001" };

test("sends only what changed", () => {
  expect(toPayload(profile, profile)).toEqual({});
  expect(toPayload({ ...profile, name: "Lan Anh", email: "" }, profile)).toEqual({ name: "Lan Anh", email: "" });
});

test("a profile without an email has no change in it", () => {
  const { name, phone } = profile;
  expect(toPayload(toFormValues({ name, phone }), { name, phone })).toEqual({});
});

test("accepts a phone with spaces, which the backend removes", () => {
  expect(profileSchema.safeParse({ ...profile, phone: " 0900 000 001 " }).success).toBe(true);
  expect(profileSchema.safeParse({ ...profile, phone: "+84900000001" }).success).toBe(false);
});
