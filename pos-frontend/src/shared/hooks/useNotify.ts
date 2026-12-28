import { enqueueSnackbar } from "notistack";
import type { OptionsObject } from "notistack";
import { getErrorMessage } from "@/shared/lib/apiError";
import { isTimeoutError } from "@/shared/lib/requestTimeout";

type NotifyOptions = Omit<OptionsObject, "variant">;

/** The text after a timeout asks the user to check something, so it stays longer than others. */
const TIMEOUT_DURATION_MS = 10_000;

export interface Notify {
  success: (message: string, options?: NotifyOptions) => void;
  info: (message: string, options?: NotifyOptions) => void;
  warning: (message: string, options?: NotifyOptions) => void;
  /** Takes a message or anything that was caught; see `getErrorMessage`. */
  error: (error: unknown, fallback?: string, options?: NotifyOptions) => void;
}

const notify: Notify = {
  success: (message, options) => {
    enqueueSnackbar(message, { ...options, variant: "success" });
  },
  info: (message, options) => {
    enqueueSnackbar(message, { ...options, variant: "info" });
  },
  warning: (message, options) => {
    enqueueSnackbar(message, { ...options, variant: "warning" });
  },
  error: (error, fallback, options) => {
    enqueueSnackbar(getErrorMessage(error, fallback), {
      ...(isTimeoutError(error) && { autoHideDuration: TIMEOUT_DURATION_MS }),
      ...options,
      variant: "error",
    });
  },
};

/** Snackbar notifications. The returned object never changes, so it is safe in dependency arrays. */
export const useNotify = (): Notify => notify;
