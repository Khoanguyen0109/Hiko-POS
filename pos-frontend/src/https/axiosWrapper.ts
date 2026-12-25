import axios, { isAxiosError } from "axios";
import type { InternalAxiosRequestConfig } from "axios";
import type { SessionStore } from "../types/store";
import { clearAuthData, getAuthToken } from "../utils/auth";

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

// On 401, clear local auth cache and redirect to login
axiosInstance.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (isAxiosError(error) && error.response?.status === 401) {
      clearAuthData();
      window.location.href = "/auth";
    }
    return Promise.reject(error);
  }
);

export const axiosWrapper = axiosInstance;
