// @vitest-environment jsdom
import { AxiosError, AxiosHeaders } from "axios";
import type { InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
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
