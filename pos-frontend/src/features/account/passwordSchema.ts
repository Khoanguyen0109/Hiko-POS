import { z } from "zod";
import { requiredText } from "@/shared/ui/form";

/** Passwords are never trimmed: a space can be part of them. */
export const passwordSchema = z
  .object({
    currentPassword: requiredText("Current password is required"),
    newPassword: requiredText("New password is required").refine(
      (value) => value.trim() === "" || value.length >= 6,
      "New password must be at least 6 characters long"
    ),
    confirmPassword: requiredText("Please confirm your new password"),
  })
  .superRefine(({ newPassword, confirmPassword }, context) => {
    if (confirmPassword.trim() !== "" && newPassword !== confirmPassword) {
      context.addIssue({ code: "custom", path: ["confirmPassword"], message: "Passwords do not match" });
    }
  });

export type PasswordFormValues = z.output<typeof passwordSchema>;

export const EMPTY_PASSWORDS: PasswordFormValues = { currentPassword: "", newPassword: "", confirmPassword: "" };
