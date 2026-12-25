import { useEffect, useState } from "react";
import { getUserData } from "@/https";
import { useAppDispatch } from "@/redux/hooks";
import { setActiveStore, setStores } from "@/redux/slices/storeSlice";
import { setUser } from "@/redux/slices/userSlice";
import type { SessionStore } from "@/types/store";
import { clearAuthData, getStoredUser } from "@/utils/auth";
import { logger } from "@/utils/logger";

const readSavedStoreId = (): string | undefined => {
  try {
    const saved = JSON.parse(localStorage.getItem("activeStore") ?? "null") as Pick<SessionStore, "_id"> | null;
    return saved?._id;
  } catch {
    return undefined;
  }
};

/** The saved store, if the user still has it, or else the only one. */
const findActiveStore = (stores: SessionStore[]): SessionStore | undefined => {
  const savedId = readSavedStoreId();
  return stores.find((store) => store._id === savedId) ?? (stores.length === 1 ? stores[0] : undefined);
};

/** Restores the session of an earlier visit, once at start. Returns true until that is done. */
export const useSessionCheck = (): boolean => {
  const dispatch = useAppDispatch();
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    const restoreSession = async (): Promise<void> => {
      // Only a saved profile is worth asking for; the token or the cookie does the authentication.
      if (getStoredUser()) {
        try {
          const response = await getUserData();
          const session = response.data.data;
          dispatch(setUser(session));

          if (session.stores?.length > 0) {
            dispatch(setStores(session.stores));
            const activeStore = findActiveStore(session.stores);
            if (activeStore) dispatch(setActiveStore(activeStore));
          }
        } catch (error: unknown) {
          logger.error("Session validation failed:", error);
          clearAuthData();
        }
      }
      setIsChecking(false);
    };

    void restoreSession();
  }, [dispatch]);

  return isChecking;
};
