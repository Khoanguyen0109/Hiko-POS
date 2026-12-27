import type { z } from "zod";
import { memberSchemas } from "@/components/members/memberSchema";
import type { User } from "@/types/user";

/** The same rules as when an admin edits the member. */
export const profileSchema = memberSchemas.edit.pick({ name: true, email: true, phone: true });

export type ProfileFormValues = z.output<typeof profileSchema>;

export const toFormValues = (profile: Partial<User> | undefined): ProfileFormValues => ({
  name: profile?.name ?? "",
  email: profile?.email ?? "",
  phone: profile?.phone ?? "",
});

/** Only what changed, as typed: the backend trims it. An empty email clears it. */
export const toPayload = (
  { name, email, phone }: ProfileFormValues,
  profile: Partial<User> | undefined
): Partial<ProfileFormValues> => {
  const saved = toFormValues(profile);
  return {
    ...(name !== saved.name && { name }),
    ...(email !== saved.email && { email }),
    ...(phone !== saved.phone && { phone }),
  };
};
