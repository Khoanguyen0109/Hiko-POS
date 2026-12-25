// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import type { ComponentType, ReactElement } from "react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import { lazyPage } from "./lazyPage";
import type { LazyPage } from "./lazyPage";
import { PageSlot } from "./PageSlot";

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

const openStart = (page: LazyPage): void => {
  render(
    <MemoryRouter>
      <Link to="/counter/1">One</Link>
      <Link to="/counter/2">Two</Link>
      <Routes>
        <Route path="/" element={<p>Start</p>} />
        <Route path="/counter/1" element={<PageSlot page={page} />} />
        <Route path="/counter/2" element={<PageSlot page={page} />} />
      </Routes>
    </MemoryRouter>
  );
};

afterEach(cleanup);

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
