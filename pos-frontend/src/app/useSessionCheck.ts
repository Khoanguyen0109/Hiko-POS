import { isAxiosError } from "axios";
import { useCallback, useEffect, useState } from "react";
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

/** The backend answers 401 for an invalid token or a deleted user, and 403 for a deactivated one. */
const isSessionRefused = (error: unknown): boolean =>
  isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403);

interface SessionCheck {
  /** `failed`: the server did not tell whether the saved session is valid, so there is no user yet. */
  status: "checking" | "failed" | "done";
  retry: () => void;
  /** Gives up the saved session, so that the user can sign in again. */
  forget: () => void;
}

/** Restores the session of an earlier visit, once at start. */
export const useSessionCheck = (): SessionCheck => {
  const dispatch = useAppDispatch();
  const [status, setStatus] = useState<SessionCheck["status"]>("checking");

  const restoreSession = useCallback(async (): Promise<void> => {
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
        if (!isSessionRefused(error)) {
          setStatus("failed");
          return;
        }
        clearAuthData();
      }
    }
    setStatus("done");
  }, [dispatch]);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  const retry = useCallback((): void => {
    setStatus("checking");
    void restoreSession();
  }, [restoreSession]);

  const forget = useCallback((): void => {
    clearAuthData();
    setStatus("done");
  }, []);

  return { status, retry, forget };
};
