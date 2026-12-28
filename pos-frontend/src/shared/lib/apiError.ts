import { isAxiosError } from "axios";
import { isTimeoutError } from "./requestTimeout";

const readText = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value : undefined;

const readField = (value: unknown, field: string): unknown =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>)[field] : undefined;

/**
 * The text to show for a caught error, or the fallback when it holds none.
 * An axios error without a server message gives the fallback, because its own text is
 * technical ("Request failed with status code 500"). Only the text of a timeout is for users.
 */
export const getErrorMessage = (error: unknown, fallback = "Something went wrong"): string => {
  if (isAxiosError(error)) {
    if (isTimeoutError(error)) return error.message;
    return readText(readField(error.response?.data, "message")) ?? fallback;
  }

  // RTK Query errors carry the response in `data`; `Error` and serialized errors have a `message`.
  const data = readField(error, "data");
  return (
    readText(error) ??
    readText(data) ??
    readText(readField(data, "message")) ??
    readText(readField(error, "message")) ??
    fallback
  );
};
