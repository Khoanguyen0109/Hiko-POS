// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import type { EnhancedStore } from "@reduxjs/toolkit";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren, ReactElement } from "react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { baseApi } from "@/redux/api/baseApi";
import { useRecipeQueries } from "./useRecipeQueries";

const { server } = vi.hoisted(() => ({ server: { answer: {} as object } }));

vi.mock("@/redux/api/axiosBaseQuery", () => ({
  axiosBaseQuery: () => async ({ url }: { url: string }) => {
    await Promise.resolve();
    return url.startsWith("/api/recipe/") ? server.answer : { data: [] };
  },
}));

const createStore = (): EnhancedStore =>
  configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (getDefault) => getDefault().concat(baseApi.middleware),
  });

let store: EnhancedStore;
/** What the hook returned in each render, without repeats. */
let seen: string[];

const Wrapper = ({ children }: PropsWithChildren): ReactElement => <Provider store={store}>{children}</Provider>;

const open = (): { unmount: () => void } =>
  renderHook(
    () => {
      const { status, recipe } = useRecipeQueries("dish", "latte");
      const shown = `${status} ${recipe?.notes ?? "-"}`;
      if (seen.at(-1) !== shown) seen.push(shown);
    },
    { wrapper: Wrapper }
  );

const refetch = (): Promise<void> =>
  act(async () => {
    store.dispatch(baseApi.util.invalidateTags([{ type: "Recipe", id: "latte" }] as never));
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  store = createStore();
  seen = [];
  server.answer = { data: { notes: "old" } };
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("never gives an old recipe from the cache as the current one", async () => {
  const first = open();
  await waitFor(() => expect(seen).toEqual(["loading -", "ready old"]));
  first.unmount();

  vi.setSystemTime(Date.now() + 10 * 60_000);
  server.answer = { data: { notes: "new" } };
  seen = [];
  open();
  await waitFor(() => expect(seen).toEqual(["loading -", "ready new"]));
});

test.each([
  ["a recipe", { data: { notes: "old" } }, "ready old"],
  ["no recipe", { error: { status: 404 } }, "ready -"],
])("stays ready while %s is fetched again, and when that fails", async (_name, answer, ready) => {
  server.answer = answer;
  open();
  await waitFor(() => expect(seen).toEqual(["loading -", ready]));
  server.answer = { error: { status: 500 } };
  await refetch();
  expect(seen).toEqual(["loading -", ready]);
  server.answer = { data: { notes: "new" } };
  await refetch();
  expect(seen).toEqual(["loading -", ready, "ready new"]);
});
