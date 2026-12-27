import { z } from "zod";
import { requiredText } from "@/shared/ui/form";

/** Same rule as `phoneSchema` in `pos-backend/validators/userValidator.ts`, which also trims. */
export const phoneNumber = requiredText("Phone number is required").refine(
  (value) => value.trim() === "" || /^\d{10}$/.test(value.trim()),
  "Phone number must be exactly 10 digits"
);

/**
 * Must never be stricter than `loginSchema` in the backend, or existing users cannot sign in.
 * So there is no minimum length for the password, and one of only spaces is allowed.
 */
export const loginSchema = z.object({
  phone: phoneNumber,
  password: z.string().min(1, "Password is required"),
});

export type LoginFormInput = z.input<typeof loginSchema>;
export type LoginFormValues = z.output<typeof loginSchema>;

export const LOGIN_DEFAULTS: LoginFormInput = { phone: "", password: "" };
