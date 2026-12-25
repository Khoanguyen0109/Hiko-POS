import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it } from "vitest";
import { getErrorMessage } from "./apiError";

const axiosError = (data?: unknown): AxiosError =>
  new AxiosError(
    "Request failed with status code 500",
    undefined,
    undefined,
    undefined,
    data === undefined
      ? undefined
      : { data, status: 500, statusText: "", headers: {}, config: { headers: new AxiosHeaders() } }
  );

describe("getErrorMessage", () => {
  it.each([
    ["a string", "Table is taken", "Table is taken"],
    ["an RTK Query error with text", { status: 400, data: "Table is taken" }, "Table is taken"],
    ["an RTK Query error with a body", { status: 400, data: { message: "Table is taken" } }, "Table is taken"],
    ["an axios error with a server message", axiosError({ message: "Table is taken" }), "Table is taken"],
    ["an Error", new Error("Table is taken"), "Table is taken"],
    ["a serialized error", { name: "TypeError", message: "Table is taken" }, "Table is taken"],
  ])("reads %s", (_name, error, expected) => {
    expect(getErrorMessage(error, "Failed")).toBe(expected);
  });

  it.each([
    ["undefined", undefined],
    ["null", null],
    ["a number", 500],
    ["an empty string", ""],
    ["an empty object", {}],
    ["an RTK Query error without data", { status: undefined, data: undefined }],
    ["a body without a message", { status: 500, data: { code: 1 } }],
    ["a message that is not text", { status: 500, data: { message: { vi: "Lỗi" } } }],
    ["an axios error without a response", axiosError()],
    ["an axios error without a server message", axiosError("<html></html>")],
    ["an Error without a message", new Error()],
  ])("uses the fallback for %s", (_name, error) => {
    expect(getErrorMessage(error, "Failed")).toBe("Failed");
  });

  it("shows the text of a timeout, which is written for users", () => {
    const error = new AxiosError("The server took too long to answer.", "ETIMEDOUT");
    expect(getErrorMessage(error, "Failed")).toBe("The server took too long to answer.");
  });

  it("has a general message when no fallback is given", () => {
    expect(getErrorMessage({})).toBe("Something went wrong");
  });
});
