import type { StoreRole } from "@/constants/roles";
import type { Store } from "./store";
import type { User } from "./user";

/** A store in the `assignedStores` of a member. */
export interface AssignedStore extends Pick<Store, "_id" | "name" | "code"> {
  storeRole: StoreRole;
  /** False when the assignment has ended or the store is closed. */
  isActive: boolean;
}

/** A user as returned by `GET /api/member`. */
export interface Member extends User {
  assignedStores?: AssignedStore[];
}
