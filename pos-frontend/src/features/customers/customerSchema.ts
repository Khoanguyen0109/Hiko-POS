import { z } from "zod";
import type { Customer } from "@/types/customer";

/** Both names are optional; the phone number identifies the customer. */
export const customerSchema = z.object({ name: z.string(), nickname: z.string() });

export type CustomerFormInput = z.input<typeof customerSchema>;
export type CustomerFormValues = z.output<typeof customerSchema>;

export const toFormValues = (customer: Customer): CustomerFormInput => ({
  name: customer.name || "",
  nickname: customer.nickname || "",
});

/** An empty name clears the stored one. */
export const toPayload = ({ name, nickname }: CustomerFormValues): Pick<Customer, "name" | "nickname"> => ({
  name: name.trim(),
  nickname: nickname.trim(),
});
