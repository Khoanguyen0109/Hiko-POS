import { act, fireEvent, screen } from "@testing-library/react";
import { enqueueSnackbar } from "notistack";
import { vi } from "vitest";
import store from "@/redux/store";
import OrderDetail from "./OrderDetail";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";
import type { ApiRequest } from "@/pages/renderPage.testUtils";

type Fields = Record<string, unknown>;

export const ORDER_URL = "/api/order/o1234567890";

export const dishItem = {
  _id: "i1",
  itemType: "dish",
  dishId: { _id: "d1", name: "Matcha latte" },
  name: "Matcha latte",
  originalPricePerQuantity: 50000,
  pricePerQuantity: 45000,
  quantity: 2,
  originalPrice: 100000,
  price: 90000,
  category: "Tea",
  image: "/latte.jpg",
  variant: { size: "Large", price: 40000, cost: 9000 },
  toppings: [{ _id: "x1", toppingId: { _id: "t1" }, name: "Pearls", price: 10000, quantity: 1 }],
  note: "Less ice",
};

/** An old line, without prices per piece. */
export const toppingItem = { _id: "i2", itemType: "topping", toppingId: "t2", name: "Foam", price: 20000, quantity: 2 };

export const customer = { _id: "c1", name: "Lan Tran", phone: "0900000001", nickname: "Lanny" };

export const percentReward = {
  rewardProgramId: "p1",
  name: "Tenth order",
  type: "percentage_discount",
  discountPercent: 15,
};
export const freeDishReward = { rewardProgramId: "p2", name: "Free tea", type: "free_dish", maxFreeDishValue: 1000 };

const order: Fields = {
  _id: "o1234567890",
  orderStatus: "progress",
  paymentMethod: null,
  thirdPartyVendor: "None",
  items: [dishItem, toppingItem],
  bills: { subtotal: 120000, promotionDiscount: 0, total: 120000, tax: 0, totalWithTax: 120000 },
  appliedPromotions: [],
  customer: null,
};

/** What the fake backend holds, and what it was asked. */
export const backend: {
  order: Fields | null;
  promotions: Fields[];
  rewards: unknown;
  customers: Fields[];
  requests: ApiRequest[];
  /** Runs before a save is answered; may wait or throw. */
  beforeSave: () => Promise<void> | void;
} = { order: null, promotions: [], rewards: null, customers: [], requests: [], beforeSave: () => undefined };

const answer = async (request: ApiRequest): Promise<unknown> => {
  const { method, url, body } = request;
  backend.requests.push(request);
  if (method !== "get") {
    await backend.beforeSave();
    return url === "/api/customer/" ? { _id: "c9", ...(body as Fields) } : backend.order;
  }
  if (url === ORDER_URL) return backend.order;
  if (url === "/api/promotion") return backend.promotions;
  if (url === "/api/customer/search") return backend.customers;
  if (url.endsWith("/rewards")) return backend.rewards;
  if (url === "/api/category") return [{ _id: "k1", name: "Tea", isActive: true }];
  if (url === "/api/dish") return [{ _id: "d2", name: "Oolong", price: 30000, isAvailable: true, category: { _id: "k1", name: "Tea" } }];
  if (url === "/api/topping") return [{ _id: "t3", name: "Jelly", price: 7000, isAvailable: true }];
  return [];
};

/** Empties the fake backend, except for the order. Call it before each test. */
export const startBackend = (): void => {
  Object.assign(backend, {
    order,
    promotions: [],
    rewards: { rewards: [], progress: [] },
    customers: [],
    requests: [],
    beforeSave: () => undefined,
  });
  answerRequests(answer);
  vi.mocked(enqueueSnackbar).mockReset();
};

/** Waits for the answers so far, and for the requests that follow from them. */
export const settle = async (): Promise<void> => {
  for (let round = 0; round < 3; round += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      // RTK Query tells the components about an answer up to a frame later. Any other action does it at once.
      store.dispatch({ type: "test/settle" });
    });
  }
};

type PageOptions = Parameters<typeof renderPage>[1];

/** Opens an order that differs from the usual one in some fields. */
export const openOrder = async (changes: object = {}, options: PageOptions = {}): ReturnType<typeof renderPage> => {
  if (backend.order) backend.order = { ...backend.order, ...changes };
  const view = await renderPage(<OrderDetail />, {
    path: "/orders/:orderId",
    address: "/orders/o1234567890",
    ...options,
  });
  await settle();
  return view;
};

export const click = async (target: string | RegExp | HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(target instanceof HTMLElement ? target : screen.getByRole("button", { name: target }));
  });
  await settle();
};

/** The saves so far: method, address and body, as they are sent. */
export const saves = (): unknown[] =>
  backend.requests.filter(({ method }) => method !== "get").map(({ method, url, body }) => [method, url, body]);

/** The messages so far, with their kind. */
export const messages = (): unknown[] =>
  vi.mocked(enqueueSnackbar).mock.calls.map((call) => {
    const [message, options] = call as unknown as [string, { variant: string }];
    return [options.variant, message];
  });

export const failSaves = (message = "The server says no"): void => {
  backend.beforeSave = () => {
    throw new Error(message);
  };
};

/** The text of an element with normal spaces, because prices have a protected one. */
export const textOf = (element: Element | null | undefined): string => (element?.textContent ?? "").replace(/\s/g, " ");

/** The panel below a heading. */
export const panel = (name: string): string => textOf(screen.getByRole("heading", { name }).parentElement);
