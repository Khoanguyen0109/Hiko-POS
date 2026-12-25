import { z } from "zod";
import { USER_ROLE } from "@/constants/roles";
import { omitEmpty, requiredText } from "@/shared/ui/form";
import type { RegisterPayload } from "@/types/auth";
import { phoneNumber } from "./loginSchema";

const isEmail = (value: string): boolean => z.email().safeParse(value).success;

/** Same rules as `registerSchema` in `pos-backend/validators/userValidator.ts`, which also trims. */
export const registerSchema = z.object({
  name: requiredText("Name is required")
    .refine((value) => value.trim().length !== 1, "Name must be at least 2 characters")
    .refine((value) => value.trim().length <= 100, "Name must not exceed 100 characters"),
  email: z.string().refine((value) => value.trim() === "" || isEmail(value.trim()), "Invalid email address"),
  phone: phoneNumber,
  password: z.string().min(1, "Password is required").min(6, "Password must be at least 6 characters"),
});

export type RegisterFormInput = z.input<typeof registerSchema>;
export type RegisterFormValues = z.output<typeof registerSchema>;

export const REGISTER_DEFAULTS: RegisterFormInput = { name: "", email: "", phone: "", password: "" };

/** Public sign-up always creates a plain user; the backend refuses any other role. */
export const toPayload = ({ email, ...values }: RegisterFormValues): RegisterPayload => ({
  ...values,
  ...omitEmpty({ email: email.trim() }),
  role: USER_ROLE.USER,
});
