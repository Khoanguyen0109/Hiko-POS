import type { Customer } from "@/types/customer";

/** Up to two letters for the avatar of a customer, or the first digit of the phone number. */
export const getInitials = ({ name, nickname, phone }: Pick<Customer, "name" | "nickname" | "phone">): string =>
  (name || nickname || phone || "?")
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
