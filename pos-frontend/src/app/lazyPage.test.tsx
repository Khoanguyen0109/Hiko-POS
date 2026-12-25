// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import type { ComponentType, ReactElement } from "react";
import { Provider } from "react-redux";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import ErrorBoundary from "@/components/shared/ErrorBoundary";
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

const openStart = (page: LazyPage, cartItems: object[] = []): void => {
  render(
    <Provider store={configureStore({ reducer: { cart: () => ({ items: cartItems }) } })}>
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
};

beforeEach(() => {
  // React and the error boundary report every caught error.
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.mocked(reloadPage).mockReset();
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

const FAILURE = "This page could not be loaded";

/** Opens a page whose file is gone. Vercel answers with index.html, so the import fails on its type. */
const openMissing = async (cartItems?: object[]): Promise<ReturnType<typeof createPage>> => {
  const created = createPage();
  created.load.mockRejectedValue(new TypeError("'text/html' is not a valid JavaScript MIME type."));
  openStart(created.page, cartItems);
  fireEvent.click(screen.getByText("One"));
  await act(async () => Promise.resolve());
  return created;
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

test("keeps an order in the cart: no reload, a warning, and the other pages still work", async () => {
  await openMissing([{ name: "Latte" }]);
  expect(reloadPage).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toContain("Reloading removes the items in the cart");

  fireEvent.click(screen.getByText("Start link"));
  expect(screen.queryByText("Start")).not.toBeNull();
  expect(screen.queryByText(FAILURE)).toBeNull();

  fireEvent.click(screen.getByText("One"));
  fireEvent.click(screen.getByText("Reload page"));
  expect(reloadPage).toHaveBeenCalledTimes(1);
});

test("the retry button fetches the code again", async () => {
  const { load } = await openMissing([{ name: "Latte" }]);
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
