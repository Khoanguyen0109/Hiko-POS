import { isAxiosError } from "axios";

/**
 * Longer than the 30 seconds for which the MongoDB driver of the backend waits for a database
 * that is away for a moment. A save can still succeed after that wait.
 */
export const REQUEST_TIMEOUT_MS = 45_000;

/**
 * For the assistant, reports, long lists and recalculations. The slowest is the assistant: the
 * backend allows its model calls 96 seconds together (two of 8 and four of 20).
 */
export const SLOW_REQUEST_TIMEOUT_MS = 120_000;

/** The `status` of an RTK Query error after a timeout. */
export const TIMEOUT_STATUS = "TIMEOUT";

/** The `status` of an RTK Query error when the connection failed before an answer came. */
export const NO_RESPONSE_STATUS = "NO_RESPONSE";

const TIMED_OUT = "The server took too long to answer.";

/** Shown when a request only reads. */
export const READ_TIMEOUT_MESSAGE = `${TIMED_OUT} Try again.`;

/** Shown for a save, because the server may have finished it after the timeout. */
export const SAVE_TIMEOUT_MESSAGE = `${TIMED_OUT} It may have been saved, so check before you enter it again.`;

const hasStatus = (error: unknown, status: string): boolean =>
  typeof error === "object" && error !== null && "status" in error && error.status === status;

/** True for an axios error or an RTK Query error that a timeout caused. */
export const isTimeoutError = (error: unknown): boolean =>
  isAxiosError(error) ? error.code === "ETIMEDOUT" : hasStatus(error, TIMEOUT_STATUS);

/**
 * True for an axios error or an RTK Query error without any answer, other than after a timeout.
 * The server may have received the request, so a save may have gone through.
 */
export const isNoResponseError = (error: unknown): boolean =>
  isAxiosError(error) ? !error.response && !isTimeoutError(error) : hasStatus(error, NO_RESPONSE_STATUS);
