import { describe, expect, test } from "@jest/globals";
import bcrypt from "bcrypt";
import express from "express";
import request from "supertest";
import globalErrorHandler from "../middlewares/globalErrorHandler.js";
import User from "../models/userModel.js";
import userRoute from "../routes/userRoute.js";

const app = express();
app.use(express.json());
app.use("/api/user", userRoute);
app.use(globalErrorHandler);

describe("POST /api/user/register", () => {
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
});
