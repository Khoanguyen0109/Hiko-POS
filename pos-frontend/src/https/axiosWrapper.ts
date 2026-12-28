import axios, { isAxiosError } from "axios";
import type { InternalAxiosRequestConfig } from "axios";
import {
  isTimeoutError,
  READ_TIMEOUT_MESSAGE,
  REQUEST_TIMEOUT_MS,
  SAVE_TIMEOUT_MESSAGE,
} from "../shared/lib/requestTimeout";
import type { SessionStore } from "../types/store";
import { clearAuthData, getAuthToken } from "../utils/auth";

declare module "axios" {
  interface AxiosRequestConfig {
    /** Whether the request changes data, for the message after a timeout. By default all but GET do. */
    isSave?: boolean;
  }
}

interface StoreScopedRequestConfig extends InternalAxiosRequestConfig {
  /** Leave out the active store, for requests that set their own `X-Store-Id` or none. */
  skipStoreHeader?: boolean;
}

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL || "http://localhost:3000/api",
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
  timeout: REQUEST_TIMEOUT_MS,
  // Gives a timeout its own code; otherwise it has the one of an aborted request.
  transitional: { ...axios.defaults.transitional, clarifyTimeoutError: true },
  withCredentials: true, // keep sending the httpOnly cookie as fallback for same-site dev
});

// Attach auth token + active store context header on every request
axiosInstance.interceptors.request.use(
  (config: StoreScopedRequestConfig) => {
    const token = getAuthToken();
    if (token) {
      config.headers["Authorization"] = `Bearer ${token}`;
    }

    if (!config.skipStoreHeader) {
      try {
        const activeStore = JSON.parse(localStorage.getItem("activeStore") ?? "null") as Pick<SessionStore, "_id"> | null;
        if (activeStore?._id) {
          config.headers["X-Store-Id"] = activeStore._id;
        }
      } catch {
        // ignore parse errors
      }
    }
    return config;
  },
  (error: unknown) => Promise.reject(error)
);

const isSave = ({ isSave: isMarkedAsSave, method }: InternalAxiosRequestConfig): boolean =>
  isMarkedAsSave ?? (method ?? "get").toLowerCase() !== "get";

// On 401, clear local auth cache and redirect to login. A timeout gets a text for the user.
axiosInstance.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (isAxiosError(error) && error.response?.status === 401) {
      clearAuthData();
      window.location.href = "/auth";
    }
    if (isAxiosError(error) && error.config && isTimeoutError(error)) {
      error.message = isSave(error.config) ? SAVE_TIMEOUT_MESSAGE : READ_TIMEOUT_MESSAGE;
    }
    return Promise.reject(error);
  }
);

export const axiosWrapper = axiosInstance;
