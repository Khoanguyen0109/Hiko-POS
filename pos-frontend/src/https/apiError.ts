import { isAxiosError } from "axios";
import type { ApiError } from "../types/api";

/** The message sent by the backend, or the fallback when there is none. */
export const getApiErrorMessage = (error: unknown, fallback: string): string =>
  (isAxiosError<Partial<ApiError> | undefined>(error) && error.response?.data?.message) || fallback;
