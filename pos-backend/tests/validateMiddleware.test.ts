import { describe, expect, test } from "@jest/globals";
import express from "express";
import request from "supertest";
import globalErrorHandler from "../middlewares/globalErrorHandler.js";
import validate from "../middlewares/validate.js";
import { registerSchema } from "../validators/userValidator.js";

const app = express();
app.use(express.json());
app.post("/register", validate(registerSchema), (req, res) => {
  res.status(200).json(req.body);
});
app.use(globalErrorHandler);

describe("validate middleware", () => {
  test("returns 400 with every field message for a rejected body", async () => {
    const res = await request(app)
      .post("/register")
      .send({ name: "Linh", phone: "123", password: "abc", role: "User" });

    expect(res.status).toBe(400);
    expect(res.body.status).toBe(400);
    expect(res.body.message).toBe(
      "Phone number must be exactly 10 digits, Password must be at least 6 characters"
    );
  });

  test("passes the parsed data on for a valid body", async () => {
    const res = await request(app)
      .post("/register")
      .send({
        name: "  Linh  ",
        phone: " 0912345678 ",
        password: "secret1",
        role: "User",
        email: "",
        salary: 100,
      });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      name: "Linh",
      phone: "0912345678",
      password: "secret1",
      role: "User",
    });
  });
});
