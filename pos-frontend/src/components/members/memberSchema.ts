import { z } from "zod";
import { USER_ROLE } from "@/constants/roles";
import { omitEmpty, optionalNumber, requiredText } from "@/shared/ui/form";
import type { Member } from "@/types/member";

const hasMoreThanTwoDecimals = (value: number): boolean => Math.abs(value * 100 - Math.round(value * 100)) > 1e-4;

const memberFields = {
  name: requiredText("Name is required").refine(
    (value) => value.trim().length !== 1,
    "Name must be at least 2 characters long"
  ),
  email: z
    .string()
    .refine((value) => value.trim() === "" || /\S+@\S+\.\S+/.test(value), "Please enter a valid email address"),
  phone: requiredText("Phone number is required").refine(
    (value) => value.trim() === "" || /^\d{10}$/.test(value.replace(/\s/g, "")),
    "Please enter a valid phone number (exactly 10 digits)"
  ),
  // Not an enum: older accounts can have a role that is no longer offered.
  role: z.string().min(1, "Role is required"),
  salary: optionalNumber().pipe(
    z
      .number()
      .min(0, "Salary cannot be negative")
      .refine((value) => !hasMoreThanTwoDecimals(value), "Salary can have at most 2 decimals")
      .nullable()
  ),
};

const newPassword = requiredText("Password is required").refine(
  (value) => value.trim() === "" || value.length >= 6,
  "Password must be at least 6 characters long"
);

/** The password is only set when creating; the edit form has no field for it. */
export const memberSchemas = {
  create: z.object({ ...memberFields, password: newPassword }),
  edit: z.object({ ...memberFields, password: z.string() }),
};

export type MemberFormInput = z.input<typeof memberSchemas.create>;
export type MemberFormValues = z.output<typeof memberSchemas.create>;

type MemberPayload = Omit<MemberFormValues, "salary"> & { salary: number };

export const toFormValues = (member: Member | null): MemberFormInput => ({
  name: member?.name ?? "",
  email: member?.email ?? "",
  phone: member?.phone ?? "",
  password: "",
  role: member?.role ?? USER_ROLE.USER,
  salary: String(member?.salary ?? 0),
});

/** An empty salary is saved as 0. */
export const toCreatePayload = ({ salary, ...values }: MemberFormValues): Partial<MemberPayload> =>
  omitEmpty({
    ...values,
    name: values.name.trim(),
    email: values.email.trim().toLowerCase(),
    phone: values.phone.trim(),
    salary: salary ?? 0,
  });

/** Only what changed. An empty email clears it. */
export const toUpdatePayload = (
  { name, email, phone, role, salary }: MemberFormValues,
  member: Member
): Partial<Omit<MemberPayload, "password">> => {
  const saved = toFormValues(member);
  const newSalary = salary ?? 0;
  return {
    ...(name !== saved.name && { name }),
    ...(email !== saved.email && { email }),
    ...(phone !== saved.phone && { phone }),
    ...(role !== saved.role && { role }),
    ...(newSalary !== (member.salary ?? 0) && { salary: newSalary }),
  };
};
