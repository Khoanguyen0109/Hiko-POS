import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from "@jest/globals";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import StoreUser from "../models/storeUserModel.js";
import User from "../models/userModel.js";

const SECRET = "test-secret";
const member = { name: "Lan", phone: "0900000001", password: "secret1", role: "User" };

const sign = (payload: object, options: jwt.SignOptions = {}): string => jwt.sign(payload, SECRET, options);

type Middleware = (req: object, res: object, next: jest.Mock) => Promise<void>;
let isVerifiedUser: Middleware;
let isAdminOrStoreManager: Middleware;

/** Runs the middleware with a token, and returns the request and what `next` got. */
const verify = async (accessToken?: string) => {
  const req: { cookies: object; headers: object; user?: { _id: unknown } } = { cookies: { accessToken }, headers: {} };
  const next = jest.fn();
  await isVerifiedUser(req, {}, next);
  expect(next).toHaveBeenCalledTimes(1);
  return { req, error: next.mock.calls[0][0] };
};

const base64 = (text: string): string => Buffer.from(text).toString("base64url");
const userId = (): string => String(new mongoose.Types.ObjectId());

let logged: jest.SpiedFunction<typeof console.error>;

beforeEach(() => {
  logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  logged.mockRestore();
});

beforeAll(async () => {
  // The configuration reads the secret when it is loaded.
  process.env.JWT_SECRET = SECRET;
  ({ isVerifiedUser, isAdminOrStoreManager } = await import("../middlewares/tokenVerification.js"));
});

describe("isVerifiedUser", () => {
  test("lets an active user through", async () => {
    const user = await User.create(member);
    const { req, error } = await verify(sign({ _id: user._id }));
    expect(error).toBeUndefined();
    expect(String(req.user?._id)).toBe(String(user._id));
  });

  test("asks for a token", async () => {
    expect((await verify()).error).toMatchObject({ status: 401, message: "Please provide token!" });
  });

  test.each([
    ["a text that is no token", () => "nonsense"],
    ["a wrong signature", () => jwt.sign({ _id: userId() }, "other-secret")],
    ["a payload that is no JSON", () => `${base64('{"alg":"HS256","typ":"JWT"}')}.${base64("{broken")}.abc`],
    ["an expired token", () => sign({ _id: userId() }, { expiresIn: -10 })],
    ["a token that is not valid yet", () => sign({ _id: userId() }, { notBefore: 60 })],
    ["a malformed user id", () => sign({ _id: "not-an-id" })],
  ])("refuses %s", async (_name, createToken) => {
    expect((await verify(createToken())).error).toMatchObject({ status: 401, message: "Invalid Token!" });
    expect(logged).not.toHaveBeenCalled();
  });

  test("refuses a user that does not exist", async () => {
    expect((await verify(sign({ _id: userId() }))).error).toMatchObject({ status: 401, message: "User not exist!" });
  });

  test("refuses a deactivated user", async () => {
    const user = await User.create({ ...member, isActive: false });
    expect((await verify(sign({ _id: user._id }))).error).toMatchObject({
      status: 403,
      message: "Your account has been deactivated. Please contact administrator.",
    });
  });

  test("does not blame the token when the database fails", async () => {
    const cause = new Error("connect ECONNREFUSED 10.0.0.1:27017");
    jest.spyOn(User, "findById").mockRejectedValueOnce(cause);
    const { req, error } = await verify(sign({ _id: userId() }));
    expect(error).toMatchObject({ status: 503, message: "Service temporarily unavailable. Please try again." });
    expect(req.user).toBeUndefined();
    // Only the cause: no token and no headers.
    expect(logged.mock.calls).toEqual([["Authentication check failed:", cause]]);
  });
});

describe("isAdminOrStoreManager", () => {
  const check = async () => {
    const next = jest.fn();
    await isAdminOrStoreManager({ user: { _id: userId(), role: "Store manager" } }, {}, next);
    expect(next).toHaveBeenCalledTimes(1);
    return next.mock.calls[0][0];
  };

  test("refuses a store manager without a store", async () => {
    expect(await check()).toMatchObject({ status: 403, message: "No store assigned." });
  });

  test("does not deny access when the database fails", async () => {
    const cause = new Error("connect ECONNREFUSED 10.0.0.1:27017");
    jest.spyOn(StoreUser, "exists").mockImplementationOnce(() => {
      throw cause;
    });
    expect(await check()).toMatchObject({
      status: 503,
      message: "Service temporarily unavailable. Please try again.",
    });
    expect(logged.mock.calls).toEqual([["Authentication check failed:", cause]]);
  });
});
