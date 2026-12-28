// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import type { UnknownAction } from "@reduxjs/toolkit";
import { afterEach, beforeEach, expect, test } from "vitest";
import { getUserData } from "@/https";
import { axiosWrapper } from "@/https/axiosWrapper";
import { REQUEST_TIMEOUT_MS, SLOW_REQUEST_TIMEOUT_MS } from "@/shared/lib/requestTimeout";
import { promotionsApi } from "@/features/promotions/api";
import { recipesApi } from "@/features/recipes/api";
import { storageApi } from "@/features/storage/api";
import { baseApi } from "./baseApi";

const originalAdapter = axiosWrapper.defaults.adapter;
let sent: [url: string | undefined, timeout: number | undefined][];

const run = async (thunk: unknown): Promise<void> => {
  const store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (getDefault) => getDefault().concat(baseApi.middleware),
  });
  await store.dispatch(thunk as UnknownAction);
  store.dispatch(baseApi.util.resetApiState());
};

beforeEach(() => {
  sent = [];
  axiosWrapper.defaults.adapter = (config) => {
    sent.push([config.url, config.timeout]);
    return Promise.resolve({ data: { data: [] }, status: 200, statusText: "OK", headers: {}, config });
  };
});

afterEach(() => {
  axiosWrapper.defaults.adapter = originalAdapter;
});

const { getPromotionAnalytics, getPromotions } = promotionsApi.endpoints;
const { getStorageAnalytics } = storageApi.endpoints;
const { recalculateAllCosts } = recipesApi.endpoints;

test("the session check waits longer, because the app does not open without it", async () => {
  await getUserData();
  expect(sent).toEqual([["/api/user", SLOW_REQUEST_TIMEOUT_MS]]);
});

test.each([
  ["a promotion report", getPromotionAnalytics.initiate({}), "/api/promotion/analytics", SLOW_REQUEST_TIMEOUT_MS],
  ["a storage report", getStorageAnalytics.initiate({}), "/api/storage/analytics", SLOW_REQUEST_TIMEOUT_MS],
  ["a recalculation", recalculateAllCosts.initiate(undefined), "/api/recipe/recalculate-all", SLOW_REQUEST_TIMEOUT_MS],
  ["any other request", getPromotions.initiate({}), "/api/promotion", REQUEST_TIMEOUT_MS],
])("the timeout of %s", async (_name, request, url, timeout) => {
  await run(request);
  expect(sent).toEqual([[url, timeout]]);
});
