// @vitest-environment jsdom
import { AxiosError, AxiosHeaders } from "axios";
import type { InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { READ_TIMEOUT_MESSAGE, REQUEST_TIMEOUT_MS, SAVE_TIMEOUT_MESSAGE } from "@/shared/lib/requestTimeout";
import { axiosWrapper } from "./axiosWrapper";

type ScopedConfig = Parameters<typeof axiosWrapper.request>[0] & { skipStoreHeader?: boolean };

const originalAdapter = axiosWrapper.defaults.adapter;
let sent: InternalAxiosRequestConfig | undefined;

const request = async (config: ScopedConfig = {}): Promise<AxiosHeaders> => {
  await axiosWrapper.request({ url: "/api/user", ...config });
  return AxiosHeaders.from(sent?.headers);
};

beforeEach(() => {
  axiosWrapper.defaults.adapter = (config) => {
    sent = config;
    return Promise.resolve({ data: {}, status: 200, statusText: "OK", headers: {}, config });
  };
});

afterEach(() => {
  axiosWrapper.defaults.adapter = originalAdapter;
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("request headers", () => {
  test("sends the token and the active store", async () => {
    localStorage.setItem("accessToken", "token-1");
    localStorage.setItem("activeStore", JSON.stringify({ _id: "s1" }));

    const headers = await request();

    expect(headers.get("Authorization")).toBe("Bearer token-1");
    expect(headers.get("X-Store-Id")).toBe("s1");
  });

  test("sends neither when nothing is saved", async () => {
    const headers = await request();

    expect(headers.has("Authorization")).toBe(false);
    expect(headers.has("X-Store-Id")).toBe(false);
  });

  test("leaves the store out when asked to, or when the saved store is broken", async () => {
    localStorage.setItem("activeStore", JSON.stringify({ _id: "s1" }));
    expect((await request({ skipStoreHeader: true })).has("X-Store-Id")).toBe(false);

    localStorage.setItem("activeStore", "{broken");
    expect((await request()).has("X-Store-Id")).toBe(false);
  });
});

describe("failed responses", () => {
  const failWith = (status: number): void => {
    axiosWrapper.defaults.adapter = (config) =>
      Promise.reject(
        new AxiosError("failed", undefined, config, undefined, {
          data: {},
          status,
          statusText: "",
          headers: {},
          config,
        })
      );
  };

  test("rejects and keeps the session on other errors", async () => {
    localStorage.setItem("accessToken", "token-1");
    failWith(500);

    await expect(request()).rejects.toMatchObject({ response: { status: 500 } });
    expect(localStorage.getItem("accessToken")).toBe("token-1");
  });

  test("clears the saved session and opens the login page on 401", async () => {
    const location = { href: "/orders" };
    vi.stubGlobal("location", location);
    localStorage.setItem("accessToken", "token-1");
    failWith(401);

    await expect(request()).rejects.toMatchObject({ response: { status: 401 } });
    expect(localStorage.getItem("accessToken")).toBeNull();
    expect(location.href).toBe("/auth");
  });
});

describe("timeout", () => {
  const timeOut = (): void => {
    axiosWrapper.defaults.adapter = (config) => Promise.reject(new AxiosError("timeout", "ETIMEDOUT", config));
  };

  test("every request has one, and a slow request can have a longer one", async () => {
    await request();
    expect(sent?.timeout).toBe(REQUEST_TIMEOUT_MS);

    // The base query passes `undefined` for most endpoints.
    await request({ timeout: undefined });
    expect(sent?.timeout).toBe(REQUEST_TIMEOUT_MS);

    await request({ timeout: 90_000 });
    expect(sent?.timeout).toBe(90_000);
  });

  test("a server that does not answer gives the code of a timeout, not of an aborted request", async () => {
    /** A request of the browser that runs into its timeout. */
    class SilentRequest {
      timeout = 0;
      ontimeout: (() => void) | null = null;
      open = vi.fn();
      setRequestHeader = vi.fn();
      send(): void {
        setTimeout(() => this.ontimeout?.(), this.timeout);
      }
    }
    vi.stubGlobal("XMLHttpRequest", SilentRequest);
    axiosWrapper.defaults.adapter = originalAdapter;

    await expect(request({ timeout: 5 })).rejects.toMatchObject({ code: "ETIMEDOUT", message: READ_TIMEOUT_MESSAGE });
  });

  test("a save says that it may have been saved, a request that only reads does not", async () => {
    timeOut();
    await expect(request({ method: "POST" })).rejects.toMatchObject({ message: SAVE_TIMEOUT_MESSAGE });
    await expect(request({ method: "GET" })).rejects.toMatchObject({ message: READ_TIMEOUT_MESSAGE });
    await expect(request({ method: "POST", isSave: false })).rejects.toMatchObject({ message: READ_TIMEOUT_MESSAGE });
  });

  test("keeps the session", async () => {
    localStorage.setItem("accessToken", "token-1");
    timeOut();
    await expect(request()).rejects.toThrow();
    expect(localStorage.getItem("accessToken")).toBe("token-1");
  });
});
