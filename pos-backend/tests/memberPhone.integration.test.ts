import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { createMember, updateMember, updateOwnProfile } from "../controllers/memberController.js";
import User from "../models/userModel.js";
import { registerSchema } from "../validators/userValidator.js";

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

const updateOwn = async (user: unknown, body: Record<string, unknown>) => {
  const next = jest.fn();
  await updateOwnProfile({ user, body }, createResponse(), next);
  return next;
};

// Login looks for exactly the 10 digits.
describe("the phone of a member", () => {
  beforeEach(async () => {
    await User.deleteMany({});
  });

  test("is saved without spaces when creating", async () => {
    expect(await create({ ...member, phone: " 0900 000 001 " })).not.toHaveBeenCalled();
    expect((await User.findOne({ name: "Lan" }).lean())?.phone).toBe("0900000001");
  });

  test("is saved without spaces when updating", async () => {
    const { _id } = await User.create(member);
    expect(await update(_id, { phone: "0900 000 002" })).not.toHaveBeenCalled();
    expect((await User.findById(_id).lean())?.phone).toBe("0900000002");
  });

  test("is saved without spaces when members change their own profile", async () => {
    const user = await User.create(member);
    expect(await updateOwn(user, { phone: " 0900 000 002 " })).not.toHaveBeenCalled();
    expect((await User.findById(user._id).lean())?.phone).toBe("0900000002");
  });

  test("can lose the spaces of an earlier save", async () => {
    const { _id } = await User.create({ ...member, phone: "0900 000 001" });
    expect(await update(_id, { phone: "0900000001" })).not.toHaveBeenCalled();
    expect((await User.findById(_id).lean())?.phone).toBe("0900000001");
  });

  test("is a duplicate with and without spaces", async () => {
    await User.create(member);
    const other = await User.create({ ...member, phone: "0900000002" });

    expect(await create({ ...member, phone: "0900 000 001" })).toHaveBeenCalledWith(
      expect.objectContaining({ status: 400, message: "User with this phone number already exists!" })
    );
    expect(await update(other._id, { phone: "0900 000 001" })).toHaveBeenCalledWith(
      expect.objectContaining({ status: 400, message: "Phone number already in use by another user!" })
    );
    expect(await updateOwn(other, { phone: "0900 000 001" })).toHaveBeenCalledWith(
      expect.objectContaining({ status: 400, message: "Phone number already in use by another user!" })
    );
    expect(await User.countDocuments()).toBe(2);
  });

  test("is refused with spaces by the public registration", () => {
    expect(registerSchema.safeParse({ ...member, phone: "0900 000 001" }).success).toBe(false);
  });
});
