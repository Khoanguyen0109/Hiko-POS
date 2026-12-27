// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { baseApi } from "@/redux/api/baseApi";
import PromotionManager from "./PromotionManager";

interface Request {
  url: string;
  method: string;
  params?: { page: number; limit: number; search?: string; isActive?: string };
}

const { server } = vi.hoisted(() => ({ server: { names: [] as string[], pages: [] as unknown[], isDown: false } }));

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
vi.mock("@/shared/hooks/useConfirm", () => ({ useConfirm: () => () => Promise.resolve(true) }));
// Answers like the promotion controller of the backend.
vi.mock("@/redux/api/axiosBaseQuery", () => ({
  axiosBaseQuery: () => async ({ url, method, params }: Request) => {
    await Promise.resolve();
    if (method === "DELETE") {
      server.names = server.names.filter((name) => !url.endsWith(`/${name}`));
      return { data: {} };
    }
    if (server.isDown && params?.page === 1) return { error: { status: 500, data: { message: "Server is down" } } };
    const { page, search = "" } = params ?? { page: 1 };
    const limit = Number(params?.limit ?? 10);
    server.pages.push(page);
    const found = server.names.filter((name) => name.includes(search));
    const totalPages = Math.ceil(found.length / limit);
    return {
      data: {
        promotions: found.slice((page - 1) * limit, page * limit).map((name) => ({
          _id: name,
          name,
          type: "order_percentage",
          discount: { percentage: 10 },
          conditions: {},
          usageCount: 0,
          isActive: true,
          startDate: "2027-01-01",
          endDate: "2027-01-31",
        })),
        pagination: {
          currentPage: page,
          totalPages,
          totalCount: found.length,
          limit,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      },
    };
  },
}));

/** Runs an action and waits for the requests that follow from it. */
const settle = async (action: () => unknown): Promise<void> => {
  action();
  // More than once: React renders at the end of `act`, and only then sends the next request.
  for (let round = 0; round < 3; round += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
};

const open = async (count: number): Promise<void> => {
  server.names = Array.from({ length: count }, (_, index) => `promo-${index + 1}`);
  const store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (getDefault) => getDefault().concat(baseApi.middleware),
  });
  await settle(() => {
    render(
      <Provider store={store}>
        <PromotionManager />
      </Provider>
    );
  });
};

const click = async (name: string): Promise<void> => {
  await settle(() => fireEvent.click(screen.getAllByRole("button", { name })[0]));
};

const change = async (element: HTMLElement, value: string): Promise<void> => {
  await settle(() => fireEvent.change(element, { target: { value } }));
};

const names = (): (string | null)[] =>
  screen.queryAllByRole("heading", { level: 3 }).map(({ textContent }) => textContent);
const summary = (): string | null | undefined => screen.queryByText(/^Showing/)?.textContent;
const isDisabled = (name: string): boolean => screen.getByRole<HTMLButtonElement>("button", { name }).disabled;

beforeEach(() => {
  server.pages = [];
  server.isDown = false;
});

afterEach(cleanup);

test("shows the range and moves between the pages", async () => {
  await open(21);
  expect(summary()).toBe("Showing 1 to 10 of 21 results");
  expect([isDisabled("Previous"), isDisabled("Next")]).toEqual([true, false]);

  await click("Next");
  expect(names()[0]).toBe("promo-11");
  expect(summary()).toBe("Showing 11 to 20 of 21 results");
  expect([isDisabled("Previous"), isDisabled("Next")]).toEqual([false, false]);

  await click("3");
  expect(names()).toEqual(["promo-21"]);
  expect(summary()).toBe("Showing 21 to 21 of 21 results");
  expect([isDisabled("Previous"), isDisabled("Next")]).toEqual([false, true]);

  await click("Previous");
  expect(names()[0]).toBe("promo-11");
});

test.each([
  ["search", () => screen.getByPlaceholderText("Search promotions..."), "promo"],
  ["status", () => screen.getAllByRole("combobox")[0], "true"],
  ["type", () => screen.getAllByRole("combobox")[1], "order_percentage"],
  ["number per page", () => screen.getAllByRole("combobox")[2], "5"],
])("a new %s starts at the first page", async (_name, getInput, value) => {
  await open(21);
  await click("3");
  await change(getInput(), value);
  expect(names()[0]).toBe("promo-1");
  expect(summary()).toMatch(/^Showing 1 to/);
});

test("deleting the only promotion of the last page shows the page before", async () => {
  await open(11);
  await click("Next");
  expect(names()).toEqual(["promo-11"]);
  let wasEmpty = false;
  const observer = new MutationObserver(() => {
    wasEmpty ||= screen.queryByText("No promotions found") !== null;
  });
  observer.observe(document.body, { childList: true, subtree: true });
  await click("Delete");
  observer.disconnect();
  expect(names()).toHaveLength(10);
  expect(names()[0]).toBe("promo-1");
  expect(wasEmpty).toBe(false);
  expect(server.pages.at(-1)).toBe(1);
});

test("deleting the last promotion of all shows that there are none", async () => {
  await open(1);
  await click("Delete");
  expect(screen.getByText("No promotions found")).toBeTruthy();
});

test("shows an error with a retry when the last remaining page fails to load", async () => {
  await open(11);
  await click("Next");
  server.isDown = true;
  // Only the page that is shown now is in the cache.
  await click("Delete");
  expect(screen.queryByText("Loading promotions...")).toBeNull();
  expect(screen.getByRole("alert").textContent).toContain("Server is down");

  server.isDown = false;
  await click("Try again");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(names()[0]).toBe("promo-1");
});

test("shows an error instead of an empty list when the first load fails", async () => {
  server.isDown = true;
  await open(3);
  expect(screen.queryByText("No promotions found")).toBeNull();
  await click("Try again");
  expect(screen.getByRole("alert").textContent).toContain("Server is down");
});
