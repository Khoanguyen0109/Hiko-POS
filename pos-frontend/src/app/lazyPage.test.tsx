// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import type { EnhancedStore, UnknownAction } from "@reduxjs/toolkit";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import type { ComponentType, ReactElement } from "react";
import { Provider } from "react-redux";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import ErrorBoundary from "@/components/shared/ErrorBoundary";
import { logger } from "@/utils/logger";
import { lazyPage } from "./lazyPage";
import type { LazyPage } from "./lazyPage";
import { PageSlot } from "./PageSlot";
import { reloadPage } from "./reloadPage";

vi.mock("./reloadPage", () => ({ reloadPage: vi.fn() }));

const START: LazyPage = {
  name: "Start",
  Page: () => <p>Start</p>,
  preload: () => Promise.resolve(),
  reset: () => undefined,
};

const Counter = (): ReactElement => {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount(count + 1)}>Count {count}</button>;
};

/** A page whose code arrives when the test says so. */
const createPage = (): { page: LazyPage; load: ReturnType<typeof vi.fn>; arrive: () => Promise<void> } => {
  let resolve: (module: { default: ComponentType }) => void = () => undefined;
  const load = vi.fn(() => new Promise<{ default: ComponentType }>((done) => (resolve = done)));
  return {
    page: lazyPage("Counter", load),
    load,
    arrive: () => act(async () => resolve({ default: Counter })),
  };
};

interface OrderState {
  cart: { items: object[] };
  customer: { customerName: string; table: object | null };
  rewards: { customerId: string | null };
}

const NO_ORDER: OrderState = {
  cart: { items: [] },
  customer: { customerName: "", table: null },
  rewards: { customerId: null },
};
const LATTE = { cart: { items: [{ name: "Latte" }] } };

const setOrder = (order: Partial<OrderState>): { type: "setOrder"; order: Partial<OrderState> } => ({
  type: "setOrder",
  order,
});

const openStart = (page: LazyPage, order: Partial<OrderState> = {}): EnhancedStore => {
  const store = configureStore({
    reducer: (state: OrderState = { ...NO_ORDER, ...order }, action: UnknownAction): OrderState =>
      action.type === "setOrder" ? { ...state, ...(action as ReturnType<typeof setOrder>).order } : state,
  });
  render(
    <Provider store={store}>
      <ErrorBoundary>
        <MemoryRouter>
          <Link to="/">Start link</Link>
          <Link to="/counter/1">One</Link>
          <Link to="/counter/2">Two</Link>
          <Routes>
            <Route path="/" element={<PageSlot page={START} />} />
            <Route path="/counter/1" element={<PageSlot page={page} />} />
            <Route path="/counter/2" element={<PageSlot page={page} />} />
          </Routes>
        </MemoryRouter>
      </ErrorBoundary>
    </Provider>
  );
  return store;
};

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(new Response());
  vi.stubGlobal("fetch", fetchMock);
  // React and the error boundary report every caught error.
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.mocked(reloadPage).mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("shows the loading state in place of the page, and the page when its code arrives", async () => {
  const { page, arrive } = createPage();
  openStart(page);

  fireEvent.click(screen.getByText("One"));
  expect(screen.queryByText("Start")).toBeNull();
  expect(screen.getByRole("status").textContent).toBe("Loading page...");
  expect(screen.queryByText("One")).not.toBeNull();

  await arrive();
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.queryByText("Count 0")).not.toBeNull();
});

test("a preloaded page appears at once, without the loading state", async () => {
  const { page, arrive } = createPage();
  void page.preload();
  await arrive();
  openStart(page);

  fireEvent.click(screen.getByText("One"));
  // Synchronous: nothing was awaited since the click.
  expect(screen.queryByText("Count 0")).not.toBeNull();
});

test("routes that share a page keep its state", async () => {
  const { page, arrive } = createPage();
  openStart(page);
  fireEvent.click(screen.getByText("One"));
  await arrive();
  fireEvent.click(screen.getByText("Count 0"));

  fireEvent.click(screen.getByText("Two"));
  expect(screen.queryByText("Count 1")).not.toBeNull();
});

test("a failed preload is silent, and opening the page asks again", async () => {
  const { page, load, arrive } = createPage();
  load.mockRejectedValueOnce(new Error("offline"));
  await page.preload();
  openStart(page);

  fireEvent.click(screen.getByText("One"));
  await arrive();
  expect(load).toHaveBeenCalledTimes(2);
  expect(screen.queryByText("Count 0")).not.toBeNull();
});

/** Lets the import and the request to the server finish. */
const settle = (): Promise<void> => act(async () => new Promise((resolve) => setTimeout(resolve, 0)));

const FAILURE = "This page could not be loaded";

/** Opens a page whose file is gone. Vercel answers with index.html, so the import fails on its type. */
const openMissing = async (
  order?: Partial<OrderState>
): Promise<ReturnType<typeof createPage> & { store: EnhancedStore }> => {
  const created = createPage();
  created.load.mockRejectedValue(new TypeError("'text/html' is not a valid JavaScript MIME type."));
  const store = openStart(created.page, order);
  fireEvent.click(screen.getByText("One"));
  await settle();
  return { ...created, store };
};

test("missing code reloads the browser once, then shows an error with a retry button", async () => {
  await openMissing();
  expect(reloadPage).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(FAILURE)).toBeNull();
  cleanup();

  // What the reloaded browser does.
  await openMissing();
  expect(reloadPage).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(FAILURE)).not.toBeNull();
});

test("the browser may reload again after the code has loaded", async () => {
  const { load } = await openMissing();
  cleanup();

  const loaded = createPage();
  void loaded.page.preload();
  await loaded.arrive();

  expect(load).toHaveBeenCalledTimes(1);
  await openMissing();
  expect(reloadPage).toHaveBeenCalledTimes(2);
});

test("never reloads by itself when the session storage does not work", async () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("QuotaExceededError");
  });
  await openMissing();
  expect(reloadPage).not.toHaveBeenCalled();
  expect(screen.queryByText(FAILURE)).not.toBeNull();
});

test.each([
  ["items", LATTE],
  ["a table", { customer: { customerName: "", table: { tableId: "t1" } } }],
  ["a customer", { customer: { customerName: "Lan", table: null } }],
  ["a customer without a name, or a reward", { rewards: { customerId: "c1" } }],
])("does not reload when the order has %s", async (_name, order) => {
  await openMissing(order);
  expect(reloadPage).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toContain("Reloading removes the order you have started");
});

test("keeps a started order: the other pages still work, and only the button reloads", async () => {
  await openMissing(LATTE);

  fireEvent.click(screen.getByText("Start link"));
  expect(screen.queryByText("Start")).not.toBeNull();
  expect(screen.queryByText(FAILURE)).toBeNull();

  fireEvent.click(screen.getByText("One"));
  await settle();
  fireEvent.click(screen.getByText("Reload page"));
  expect(reloadPage).toHaveBeenCalledTimes(1);
});

test("the retry button fetches the code again", async () => {
  const { load } = await openMissing(LATTE);
  load.mockResolvedValue({ default: Counter });

  fireEvent.click(screen.getByText("Try again"));
  await act(async () => Promise.resolve());
  expect(screen.queryByText("Count 0")).not.toBeNull();
});

test("leaves the errors of a loaded page to the error boundary of the app", async () => {
  const { page, load } = createPage();
  load.mockResolvedValue({
    default: () => {
      throw new Error("bug");
    },
  });
  await page.preload();
  openStart(page);

  fireEvent.click(screen.getByText("One"));
  expect(screen.queryByText("Something went wrong")).not.toBeNull();
  expect(reloadPage).not.toHaveBeenCalled();
});

describe("a lost connection", () => {
  const expectNoReload = (): void => {
    expect(reloadPage).not.toHaveBeenCalled();
    expect(screen.queryByText(FAILURE)).not.toBeNull();
  };

  test("does not reload while the browser is offline, and does not ask the server", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await openMissing();
    expectNoReload();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("does not reload when the server does not answer, or answers with an error", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await openMissing();
    expectNoReload();
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/", expect.objectContaining({ cache: "no-store" }));
    cleanup();

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 502 }));
    await openMissing();
    expectNoReload();
  });

  test("leaves the one reload for when the server is back, and then never reloads again", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await openMissing();
    expectNoReload();

    fireEvent.click(screen.getByText("Try again"));
    await settle();
    expect(reloadPage).toHaveBeenCalledTimes(1);
    cleanup();

    await openMissing();
    fireEvent.click(screen.getByText("Try again"));
    await settle();
    expect(reloadPage).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(FAILURE)).not.toBeNull();
  });

  test("does not reload when the user left the page or started an order while the server was asked", async () => {
    let answer: (response: Response) => void = () => undefined;
    fetchMock.mockImplementation(() => new Promise((resolve) => (answer = resolve)));

    await openMissing();
    expect(screen.queryByText("Loading page...")).not.toBeNull();
    fireEvent.click(screen.getByText("Start link"));
    answer(new Response());
    await settle();
    expect(reloadPage).not.toHaveBeenCalled();
    cleanup();

    const { store } = await openMissing();
    act(() => void store.dispatch(setOrder(LATTE)));
    answer(new Response());
    await settle();
    expectNoReload();
  });
});

test("opening the page again after leaving it fetches the code again", async () => {
  const { load } = await openMissing(LATTE);
  expect(screen.queryByText(FAILURE)).not.toBeNull();
  fireEvent.click(screen.getByText("Start link"));

  load.mockResolvedValue({ default: Counter });
  fireEvent.click(screen.getByText("One"));
  await settle();
  expect(screen.queryByText("Count 0")).not.toBeNull();
});

test("also after leaving it before the failure", async () => {
  const { page, load } = createPage();
  let fail: (error: Error) => void = () => undefined;
  load.mockImplementationOnce(() => new Promise((_resolve, reject) => (fail = reject)));
  openStart(page);
  fireEvent.click(screen.getByText("One"));
  fireEvent.click(screen.getByText("Start link"));
  fail(new Error("offline"));
  await settle();

  load.mockResolvedValue({ default: Counter });
  fireEvent.click(screen.getByText("One"));
  await settle();
  expect(screen.queryByText("Count 0")).not.toBeNull();
});

test("logs the reason, because an error while the code starts looks like missing code", async () => {
  const logged = vi.spyOn(logger, "error").mockImplementation(() => undefined);
  const { load } = await openMissing(LATTE);
  const cause = new ReferenceError("x is not defined");
  load.mockRejectedValue(cause);
  fireEvent.click(screen.getByText("Try again"));
  await settle();
  expect(logged).toHaveBeenLastCalledWith("The page Counter did not load:", cause);
});
