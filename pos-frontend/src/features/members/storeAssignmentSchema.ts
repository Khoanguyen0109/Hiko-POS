import { z } from "zod";
import { STORE_ROLE } from "@/constants/roles";
import type { Member } from "@/types/member";

/** The role per store id. A store without a key is not assigned. */
export const storeAssignmentSchema = z.object({
  roles: z.record(z.string(), z.enum(STORE_ROLE)),
});

export type StoreAssignmentFormInput = z.input<typeof storeAssignmentSchema>;
export type StoreAssignmentFormValues = z.output<typeof storeAssignmentSchema>;

type StoreRoles = StoreAssignmentFormValues["roles"];

interface StoreAssignment {
  storeId: string;
  role: StoreRoles[string];
}

export const toFormValues = (member: Member): StoreAssignmentFormInput => ({
  roles: Object.fromEntries(
    (member.assignedStores ?? [])
      .filter((store) => store.isActive)
      .map((store) => [store._id, store.storeRole || STORE_ROLE.STAFF])
  ),
});

/** The complete list: the endpoint ends every assignment that is not in it. */
export const toPayload = ({ roles }: StoreAssignmentFormValues): StoreAssignment[] =>
  Object.entries(roles).map(([storeId, role]) => ({ storeId, role }));

/** Assigns a store as staff, or removes it. */
export const toggleStore = (roles: StoreRoles, storeId: string): StoreRoles => {
  const { [storeId]: role, ...otherRoles } = roles;
  return role ? otherRoles : { ...roles, [storeId]: STORE_ROLE.STAFF };
};
