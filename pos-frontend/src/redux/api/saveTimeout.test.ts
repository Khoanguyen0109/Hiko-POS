// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import type { EnhancedStore, UnknownAction } from "@reduxjs/toolkit";
import { AxiosError } from "axios";
import { afterEach, beforeEach, expect, test } from "vitest";
import { axiosWrapper } from "@/https/axiosWrapper";
import { SAVE_TIMEOUT_MESSAGE } from "@/shared/lib/requestTimeout";
import { baseApi } from "./baseApi";
import { ordersApi } from "@/features/orders/api";
import { scheduleApi } from "@/features/schedule/api";
import { trainingApi } from "./endpoints";

const originalAdapter = axiosWrapper.defaults.adapter;
let store: EnhancedStore;
/** The GET requests, in order. */
let reads: string[];
let failSave: (config: ConstructorParameters<typeof AxiosError>[2]) => AxiosError;

/** Thunks of RTK Query, whose types are lost in the untyped endpoint files. */
const run = (thunk: unknown): Promise<{ error?: { status?: string; data?: unknown } }> =>
  store.dispatch(thunk as UnknownAction) as unknown as Promise<{ error?: { status?: string; data?: unknown } }>;

beforeEach(() => {
  reads = [];
  failSave = (config) => new AxiosError("timeout", "ETIMEDOUT", config);
  axiosWrapper.defaults.adapter = (config) => {
    if (config.method !== "get") return Promise.reject(failSave(config));
    reads.push(config.url ?? "");
    return Promise.resolve({ data: { data: [] }, status: 200, statusText: "OK", headers: {}, config });
  };
  store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (getDefault) => getDefault().concat(baseApi.middleware),
  });
});

afterEach(() => {
  store.dispatch(baseApi.util.resetApiState());
  axiosWrapper.defaults.adapter = originalAdapter;
});

const { createOrder, getOrders, updateOrder, getOrderById } = ordersApi.endpoints;
const { batchAssignMembers, getAllMembersWeek } = scheduleApi.endpoints;
const { getMyTraining, toggleMySelfItem } = trainingApi.endpoints;

test.each([
  ["a new order", getOrders.initiate(undefined), createOrder.initiate({}), "/api/order"],
  ["a payment", getOrderById.initiate("o1"), updateOrder.initiate({ orderId: "o1", paymentMethod: "Cash" }), "/api/order/o1"],
  [
    "a shift assignment",
    getAllMembersWeek.initiate({ year: 2026, week: 52 }),
    batchAssignMembers.initiate({ scheduleId: "s1", memberIds: [] }),
    "/api/schedule/all-members-week/2026/52",
  ],
  ["a training item", getMyTraining.initiate(undefined), toggleMySelfItem.initiate({ itemId: "i1", checked: true }), "/api/training/me"],
])("%s that timed out is reported as maybe saved, and its data is fetched again", async (_name, query, save, url) => {
  await run(query);
  expect(reads).toEqual([url]);

  const { error } = await run(save);
  expect(error).toEqual({ status: "TIMEOUT", data: SAVE_TIMEOUT_MESSAGE });
  await expect.poll(() => reads).toEqual([url, url]);
});

test("a refused shift assignment leaves the week as it is", async () => {
  failSave = (config) =>
    new AxiosError("failed", undefined, config, undefined, {
      data: { message: "Conflict" },
      status: 409,
      statusText: "",
      headers: {},
      config: config!,
    });
  await run(getAllMembersWeek.initiate({ year: 2026, week: 52 }));

  const { error } = await run(batchAssignMembers.initiate({ scheduleId: "s1", memberIds: [] }));
  expect(error).toEqual({ status: 409, data: "Conflict" });
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(reads).toHaveLength(1);
});
