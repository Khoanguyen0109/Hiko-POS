// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ordersApi } from "@/features/orders/api";
import store from "@/redux/store";
import { OUTDATED_MESSAGE } from "@/shared/ui/form/openSheets";
import { activeStore, click, field, submit, type } from "./editedRecord.testUtils";
import { answerRequests, refetchAll, renderPage } from "./renderPage.testUtils";
import type { ApiRequest } from "./renderPage.testUtils";
import Suppliers from "@/features/storage/Suppliers";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

const SUPPLIERS = "/api/storage/supplier";
const ORDERS = "/api/order";
const NAME = /^Supplier Name/;
const PHONE = /Phone/;

let suppliers: { _id: string; [key: string]: unknown }[] = [];
/** Requests that wait, by address, with the functions that answer them. */
let held: Map<string, ((error?: Error) => void)[]>;

const hold = (url: string): void => {
  held.set(url, []);
};
const release = async (url: string, error?: Error): Promise<void> => {
  const waiting = held.get(url) ?? [];
  held.delete(url);
  await act(async () => {
    waiting.forEach((answer) => answer(error));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};
const waitIfHeld = async (url: string): Promise<void> => {
  const waiting = held.get(url);
  if (!waiting) return;
  const error = await new Promise<Error | undefined>((resolve) => waiting.push(resolve));
  if (error) throw error;
};

const answer = async ({ method, url, body }: ApiRequest): Promise<unknown> => {
  await waitIfHeld(url);
  if (method === "get") return url === SUPPLIERS ? suppliers : [];
  const id = url.split("/").at(-1);
  suppliers = suppliers.map((supplier) => (supplier._id === id ? { ...supplier, ...(body as object) } : supplier));
  return {};
};

const edit = async (index: number): Promise<void> => click(screen.getAllByTitle("Edit supplier")[index]);
const isLocked = (): boolean => field(PHONE).matches(":disabled");
const renameFirst = async (): Promise<void> => {
  await edit(0);
  type(NAME, "New farm");
  await submit();
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
};

beforeEach(async () => {
  held = new Map();
  suppliers = ["Farm", "Mill"].map((name, index) => ({ _id: `r${index + 1}`, name, phone: "0901", isActive: true }));
  answerRequests(answer);
  await renderPage(createElement(Suppliers), { activeStore });
  await screen.findAllByTitle("Edit supplier");
});
afterEach(async () => {
  vi.useRealTimers();
  for (const url of [...held.keys()]) await release(url);
  cleanup();
});

test("a record stays locked while a save of another record holds back the refetch", async () => {
  hold(`${SUPPLIERS}/r2`);
  await click(screen.getAllByTitle("Deactivate supplier")[1]);
  await renameFirst();
  await edit(0);
  expect(field(NAME).value).toBe("Farm");
  expect(isLocked()).toBe(true);

  await release(`${SUPPLIERS}/r2`);
  await waitFor(() => expect(isLocked()).toBe(false));
  expect(field(NAME).value).toBe("New farm");
  expect(within(screen.getByRole("dialog")).queryByRole("alert")).toBeNull();
  type(PHONE, "0909");
  await submit();
  expect(suppliers).toMatchObject([
    { name: "New farm", phone: "0909", isActive: true },
    { name: "Mill", isActive: false },
  ]);
});

test("a record warns about old values when a save of another record holds back the refetch for too long", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
  hold(`${SUPPLIERS}/r2`);
  await click(screen.getAllByTitle("Deactivate supplier")[1]);
  await renameFirst();
  await edit(0);
  await act(async () => vi.advanceTimersByTimeAsync(9_000));
  expect(isLocked()).toBe(true);
  expect(warning()).toBeNull();

  await act(async () => vi.advanceTimersByTimeAsync(1_000));
  expect(isLocked()).toBe(false);
  expect(field(NAME).value).toBe("Farm");
  expect(warning()?.textContent).toBe(OUTDATED_MESSAGE);
});

/** Asks for the orders, as the sidebar does every 15 seconds. */
const pollOrders = (): void => {
  void store.dispatch(ordersApi.endpoints.getOrders.initiate(undefined, { forceRefetch: true }));
};
const warning = (): HTMLElement | null => within(screen.getByRole("dialog")).queryByRole("alert");

describe("requests that have nothing to do with the record", () => {
  beforeEach(async () => {
    await act(async () => pollOrders());
  });

  test("do not lock it for longer once its refetch has started", async () => {
    hold(SUPPLIERS);
    await renameFirst();
    await edit(0);
    hold(ORDERS);
    await act(async () => pollOrders());
    expect(isLocked()).toBe(true);
    await release(SUPPLIERS);
    await waitFor(() => expect(isLocked()).toBe(false));
    expect(field(NAME).value).toBe("New farm");
    expect(warning()).toBeNull();
  });

  test("do not cause a warning when they fail", async () => {
    hold(SUPPLIERS);
    await renameFirst();
    await edit(0);
    hold(ORDERS);
    await act(async () => pollOrders());
    await release(SUPPLIERS);
    // New values would remove a warning, so they come first.
    await waitFor(() => expect(field(NAME).value).toBe("New farm"));
    await release(ORDERS, new Error("The server is away"));
    await waitFor(() => expect(isLocked()).toBe(false));
    expect(warning()).toBeNull();
  });

  test("keep it locked while they hold back its refetch", async () => {
    hold(ORDERS);
    await act(async () => pollOrders());
    await renameFirst();
    await edit(0);
    expect(isLocked()).toBe(true);
    await release(ORDERS);
    await waitFor(() => expect(isLocked()).toBe(false));
    expect(field(NAME).value).toBe("New farm");
  });
});

test("a record whose list was loaded after a failure opens without a new request", async () => {
  hold(SUPPLIERS);
  await renameFirst();
  await release(SUPPLIERS, new Error("The server is away"));
  await refetchAll();
  await screen.findByText("New farm");
  hold(SUPPLIERS);
  await edit(0);
  expect(isLocked()).toBe(false);
  expect(held.get(SUPPLIERS)).toHaveLength(0);
  expect(warning()).toBeNull();
});
