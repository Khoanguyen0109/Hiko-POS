import { act, fireEvent, screen, within } from "@testing-library/react";
import { enqueueSnackbar } from "notistack";
import { createElement } from "react";
import { vi } from "vitest";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";
import type { ApiRequest } from "@/pages/renderPage.testUtils";
import ChecklistEditor from "./ChecklistEditor";

interface Item {
  _id: string;
  title: string;
  detail?: string;
  dayNumber?: number;
  sortOrder: number;
  subItems?: Item[];
}

export const LISTS_URL = "/api/training/checklists";

// Not in the order of `sortOrder`, which decides.
export const selfItems: Item[] = [
  { _id: "i2", title: "Till", sortOrder: 1 },
  {
    _id: "i1",
    title: "Menu",
    detail: "Read it",
    sortOrder: 0,
    subItems: [
      { _id: "s2", title: "Cakes", sortOrder: 1 },
      { _id: "s1", title: "Teas", detail: "Not shown", sortOrder: 0 },
    ],
  },
];
export const dayItems: Item[] = [
  { _id: "d3", title: "Bar", dayNumber: 2, sortOrder: 0 },
  { _id: "d1", title: "Welcome", dayNumber: 1, sortOrder: 0 },
  { _id: "d2", title: "Tour", dayNumber: 1, sortOrder: 1 },
];

export const MENU = {
  _id: "i1",
  title: "Menu",
  detail: "Read it",
  subItems: [
    { _id: "s1", title: "Teas", detail: "Not shown" },
    { _id: "s2", title: "Cakes", detail: "" },
  ],
};
export const TILL = { _id: "i2", title: "Till", detail: "", subItems: [] };
const dayItem = (_id: string, title: string, dayNumber: number): object => ({
  _id,
  title,
  detail: "",
  dayNumber,
  subItems: [],
});
export const WELCOME = dayItem("d1", "Welcome", 1);
export const TOUR = dayItem("d2", "Tour", 1);
export const BAR = dayItem("d3", "Bar", 2);

interface Backend {
  lists: { self: { items: Item[] }; day: { items: Item[] } };
  /** The saves. */
  requests: ApiRequest[];
  /** Fails every request. */
  isBroken: boolean;
  failures: number;
  /** Answers a save; by default, the backend stores the items and gives new ones an id. */
  answerSave: (request: ApiRequest) => unknown;
}

export const storeItems = ({ url, body }: ApiRequest): unknown => {
  const items = (body as { items: Omit<Item, "sortOrder">[] }).items.map((item, sortOrder) => ({
    ...item,
    _id: item._id ?? `new-${item.title}`,
    sortOrder,
    subItems: item.subItems?.map((subItem, index) => ({
      ...subItem,
      _id: subItem._id ?? `new-${subItem.title}`,
      sortOrder: index,
    })),
  }));
  backend.lists = { ...backend.lists, [url.endsWith("self") ? "self" : "day"]: { items } };
  return { items };
};

const startState = (): Backend => ({
  lists: { self: { items: selfItems }, day: { items: dayItems } },
  requests: [],
  isBroken: false,
  failures: 0,
  answerSave: storeItems,
});

/** The fake backend. Change it before a request, and read what it got. */
export const backend: Backend = startState();

/** Opens the editor with a fresh backend. The test file mocks "notistack". */
export const openEditor = async (): Promise<void> => {
  vi.mocked(enqueueSnackbar).mockReset();
  Object.assign(backend, startState());
  answerRequests((request) => {
    if (backend.isBroken) {
      backend.failures += 1;
      throw new Error("The server is away");
    }
    if (request.method === "get") return request.url === LISTS_URL ? backend.lists : [];
    backend.requests.push(request);
    return backend.answerSave(request);
  });
  await renderPage(createElement(ChecklistEditor));
  await screen.findByLabelText("Item 1 title");
};

export const click = async (button: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(button);
  });
};
export const button = (name: string | RegExp): HTMLButtonElement => screen.getByRole<HTMLButtonElement>("button", { name });
export const input = (label: string): HTMLInputElement => screen.getByLabelText<HTMLInputElement>(label);
export const type = (label: string, value: string): void => {
  fireEvent.change(input(label), { target: { value } });
};
/** The segments show their number of items, or that they were edited. */
export const segment = (name: "Self-learning" | "Day plan"): HTMLElement =>
  screen.getByRole("tab", { name: new RegExp(`^${name}`) });
export const openDayPlan = (): Promise<void> => click(segment("Day plan"));
/** A button in the row of a title. */
export const rowButton = (label: string, name: string): HTMLButtonElement => {
  let row: HTMLElement | null = input(label).parentElement;
  while (row && !within(row).queryByRole("button", { name })) row = row.parentElement;
  return within(row as HTMLElement).getByRole<HTMLButtonElement>("button", { name });
};
export const titles = (): string[] => screen.getAllByLabelText<HTMLInputElement>(/^Item \d+ title$/).map(({ value }) => value);
export const section = (day: number): HTMLElement =>
  screen.getByRole("heading", { name: new RegExp(`^Day ${day}`) }).closest("section") as HTMLElement;
export const titlesOfDay = (day: number): string[] =>
  within(section(day))
    .getAllByLabelText<HTMLInputElement>(/^Item \d+ title$/)
    .map(({ value }) => value);
export const saved = (): [string, unknown][] => backend.requests.map(({ url, body }) => [url, (body as { items: unknown }).items]);
export const messages = (): unknown[] => vi.mocked(enqueueSnackbar).mock.calls.map(([message]) => message);
