import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import bcrypt from "bcrypt";
import express from "express";
import request from "supertest";
import { createMember } from "../controllers/memberController.js";
import globalErrorHandler from "../middlewares/globalErrorHandler.js";
import User from "../models/userModel.js";
import userRoute from "../routes/userRoute.js";

const app = express();
app.use(express.json());
app.use("/api/user", userRoute);
app.use(globalErrorHandler);

describe("POST /api/user/register", () => {
  beforeEach(async () => {
    await User.deleteMany({});
  });

  test("omits the password from the response but stores its hash", async () => {
    const res = await request(app)
      .post("/api/user/register")
      .send({ name: "Linh", phone: "0912345678", password: "secret1", role: "User" });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: "Linh", phone: "0912345678", role: "User" });
    expect(res.body.data).not.toHaveProperty("password");

    const stored = await User.findById(res.body.data._id).lean();
    expect(await bcrypt.compare("secret1", stored?.password ?? "")).toBe(true);
  });

  test("stores the email in lower case, so that a member cannot be created with it again", async () => {
    const res = await request(app)
      .post("/api/user/register")
      .send({ name: "Linh", phone: "0912345678", password: "secret1", role: "User", email: " Linh@Example.com " });

    expect(res.status).toBe(201);
    expect(res.body.data.email).toBe("linh@example.com");

    const next = jest.fn();
    const response = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const body = { name: "Lan", phone: "0912345679", password: "secret1", role: "User", email: "linh@example.com" };
    await createMember({ body }, response, next);
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ status: 400, message: "User with this email already exists!" })
    );
  });
});
