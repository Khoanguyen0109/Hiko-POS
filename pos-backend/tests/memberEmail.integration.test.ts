import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { createMember, updateMember, updateOwnProfile } from "../controllers/memberController.js";
import User from "../models/userModel.js";

const member = { name: "Lan", phone: "0900000001", password: "secret1", role: "User" };

const createResponse = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn() });

const create = async (body: Record<string, unknown>) => {
  const next = jest.fn();
  await createMember({ body }, createResponse(), next);
  return next;
};

const update = async (id: unknown, body: Record<string, unknown>) => {
  const next = jest.fn();
  await updateMember({ params: { id: String(id) }, body }, createResponse(), next);
  return next;
};

describe("the email of a member", () => {
  beforeEach(async () => {
    await User.deleteMany({});
  });

  test.each([undefined, "", "  "])("is optional when creating (%p)", async (email) => {
    // Two members without an email must not count as duplicates.
    await User.create({ ...member, phone: "0900000002" });
    const next = await create({ ...member, email });

    expect(next).not.toHaveBeenCalled();
    const created = await User.findOne({ phone: member.phone }).lean();
    expect(created).toMatchObject({ name: "Lan", role: "User" });
    expect(created).not.toHaveProperty("email");
  });

  test("is saved in lower case and stays unique", async () => {
    expect(await create({ ...member, email: " Lan@Example.com " })).not.toHaveBeenCalled();
    expect((await User.findOne({ phone: member.phone }).lean())?.email).toBe("lan@example.com");

    const next = await create({ ...member, phone: "0900000002", email: "LAN@example.com" });
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ status: 400, message: "User with this email already exists!" })
    );
  });

  test.each(["name", "phone", "password", "role"])("does not make the %s optional", async (field) => {
    const next = await create({ ...member, [field]: "" });
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 400 }));
    expect(await User.countDocuments()).toBe(0);
  });

  test("is cleared by an empty value, and kept when it is not sent", async () => {
    const { _id } = await User.create({ ...member, email: "lan@example.com" });

    expect(await update(_id, { name: "Lan Anh" })).not.toHaveBeenCalled();
    expect(await User.findById(_id).lean()).toMatchObject({ name: "Lan Anh", email: "lan@example.com" });

    expect(await update(_id, { email: "" })).not.toHaveBeenCalled();
    const updated = await User.findById(_id).lean();
    expect(updated).toMatchObject({ name: "Lan Anh", phone: member.phone });
    expect(updated).not.toHaveProperty("email");
  });
});

describe("the email of an own profile", () => {
  beforeEach(async () => {
    await User.deleteMany({});
  });

  const updateOwn = async (body: Record<string, unknown>) => {
    const user = await User.create({ ...member, email: "lan@example.com" });
    const next = jest.fn();
    await updateOwnProfile({ user, body }, createResponse(), next);
    return { next, saved: await User.findById(user._id).lean() };
  };

  test.each(["", "  "])("is cleared by an empty value (%p)", async (email) => {
    const { next, saved } = await updateOwn({ email });
    expect(next).not.toHaveBeenCalled();
    expect(saved).toMatchObject({ name: "Lan", phone: member.phone });
    expect(saved).not.toHaveProperty("email");
  });

  test("is kept when it is not sent", async () => {
    const { next, saved } = await updateOwn({ name: "Lan Anh" });
    expect(next).not.toHaveBeenCalled();
    expect(saved).toMatchObject({ name: "Lan Anh", email: "lan@example.com" });
  });

  test("still needs at least one field", async () => {
    const { next } = await updateOwn({});
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 400 }));
  });
});
