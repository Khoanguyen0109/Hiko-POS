// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { enqueueSnackbar } from "notistack";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { answerRequests, refetchAll, renderPage } from "@/pages/renderPage.testUtils";
import type { ApiRequest } from "@/pages/renderPage.testUtils";
import ChecklistEditor from "./ChecklistEditor";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

interface Item {
  _id: string;
  title: string;
  detail?: string;
  dayNumber?: number;
  sortOrder: number;
  subItems?: Item[];
}

const LISTS_URL = "/api/training/checklists";

// Not in the order of `sortOrder`, which decides.
const selfItems: Item[] = [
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
const dayItems: Item[] = [
  { _id: "d3", title: "Bar", dayNumber: 2, sortOrder: 0 },
  { _id: "d1", title: "Welcome", dayNumber: 1, sortOrder: 0 },
  { _id: "d2", title: "Tour", dayNumber: 1, sortOrder: 1 },
];

const MENU = {
  _id: "i1",
  title: "Menu",
  detail: "Read it",
  subItems: [
    { _id: "s1", title: "Teas", detail: "Not shown" },
    { _id: "s2", title: "Cakes", detail: "" },
  ],
};
const TILL = { _id: "i2", title: "Till", detail: "", subItems: [] };
const dayItem = (_id: string, title: string, dayNumber: number): object => ({
  _id,
  title,
  detail: "",
  dayNumber,
  subItems: [],
});
const WELCOME = dayItem("d1", "Welcome", 1);
const TOUR = dayItem("d2", "Tour", 1);
const BAR = dayItem("d3", "Bar", 2);

let lists: { self: { items: Item[] }; day: { items: Item[] } };
let requests: ApiRequest[];
/** Answers a save; by default, the backend stores the items and gives new ones an id. */
let answerSave: (request: ApiRequest) => unknown;

const storeItems = ({ url, body }: ApiRequest): unknown => {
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
  lists = { ...lists, [url.endsWith("self") ? "self" : "day"]: { items } };
  return { items };
};

beforeEach(async () => {
  vi.mocked(enqueueSnackbar).mockReset();
  lists = { self: { items: selfItems }, day: { items: dayItems } };
  requests = [];
  answerSave = storeItems;
  answerRequests((request) => {
    if (request.method === "get") return request.url === LISTS_URL ? lists : [];
    requests.push(request);
    return answerSave(request);
  });
  await renderPage(<ChecklistEditor />);
  await screen.findByLabelText("Item 1 title");
});

afterEach(cleanup);

const click = async (button: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(button);
  });
};
const button = (name: string | RegExp): HTMLButtonElement => screen.getByRole<HTMLButtonElement>("button", { name });
const input = (label: string): HTMLInputElement => screen.getByLabelText<HTMLInputElement>(label);
const type = (label: string, value: string): void => {
  fireEvent.change(input(label), { target: { value } });
};
/** The segments show their number of items, or that they were edited. */
const segment = (name: "Self-learning" | "Day plan"): HTMLElement =>
  screen.getByRole("tab", { name: new RegExp(`^${name}`) });
const openDayPlan = (): Promise<void> => click(segment("Day plan"));
/** A button in the row of a title. */
const rowButton = (label: string, name: string): HTMLButtonElement => {
  let row: HTMLElement | null = input(label).parentElement;
  while (row && !within(row).queryByRole("button", { name })) row = row.parentElement;
  return within(row as HTMLElement).getByRole<HTMLButtonElement>("button", { name });
};
const titles = (): string[] => screen.getAllByLabelText<HTMLInputElement>(/^Item \d+ title$/).map(({ value }) => value);
const section = (day: number): HTMLElement =>
  screen.getByRole("heading", { name: new RegExp(`^Day ${day}`) }).closest("section") as HTMLElement;
const titlesOfDay = (day: number): string[] =>
  within(section(day))
    .getAllByLabelText<HTMLInputElement>(/^Item \d+ title$/)
    .map(({ value }) => value);
const saved = (): [string, unknown][] => requests.map(({ url, body }) => [url, (body as { items: unknown }).items]);
const messages = (): unknown[] => vi.mocked(enqueueSnackbar).mock.calls.map(([message]) => message);

describe("the request", () => {
  test("has every item in its order, trimmed, with only the changed list", async () => {
    type("Item 2 title", "  Cash till ");
    await click(button("Save"));

    expect(requests.map(({ method }) => method)).toEqual(["put"]);
    expect(saved()).toEqual([[`${LISTS_URL}/self`, [MENU, { ...TILL, title: "Cash till" }]]]);
    expect(Object.keys(requests[0].body as object)).toEqual(["items"]);
    expect(messages()).toEqual(["Checklists saved"]);
  });

  test("has new items and sub-items without an id", async () => {
    await click(button("Add item"));
    type("Item 3 title", "Milk");
    await click(screen.getAllByRole("button", { name: "Add sub-item" })[2]);
    type("Item 3 sub-item 1 title", " Oat ");
    await click(button("Save"));

    const milk = { title: "Milk", detail: "", subItems: [{ title: "Oat", detail: "" }] };
    expect(saved()[0][1]).toEqual([MENU, TILL, milk]);
    const [, , sent] = saved()[0][1] as object[];
    expect(Object.keys(sent)).toEqual(["title", "detail", "subItems"]);
  });

  test("has details that were added, changed or emptied", async () => {
    await click(button("+ Add detail"));
    type("Item 2 detail", " Count twice ");
    type("Item 1 detail", "");
    await click(button("Save"));
    expect(saved()[0][1]).toEqual([
      { ...MENU, detail: "" },
      { ...TILL, detail: "Count twice" },
    ]);
  });

  test("has the day plan sorted by day", async () => {
    await openDayPlan();
    await click(button("Add Day 3"));
    fireEvent.change(within(section(3)).getByLabelText("Item 1 title"), { target: { value: "Closing" } });
    await click(button("Add item to Day 1"));
    fireEvent.change(within(section(1)).getByLabelText("Item 3 title"), { target: { value: "Lunch" } });
    await click(button("Save"));

    expect(saved()).toEqual([
      [
        `${LISTS_URL}/day`,
        [
          WELCOME,
          TOUR,
          { title: "Lunch", detail: "", dayNumber: 1, subItems: [] },
          BAR,
          { title: "Closing", detail: "", dayNumber: 3, subItems: [] },
        ],
      ],
    ]);
  });

  test("sends self-learning before the day plan when both changed", async () => {
    await openDayPlan();
    type("Item 2 title", "Long tour");
    await click(segment("Self-learning"));
    type("Item 2 title", "Cash till");
    await click(button("Save"));

    await waitFor(() => expect(messages()).toEqual(["Checklists saved"]));
    expect(saved().map(([url]) => url)).toEqual([`${LISTS_URL}/self`, `${LISTS_URL}/day`]);
    expect(saved()[1][1]).toEqual([WELCOME, { ...TOUR, title: "Long tour" }, BAR]);
  });
});

describe("moving", () => {
  test("swaps items, and the ends cannot move further", async () => {
    expect(rowButton("Item 1 title", "Move up").disabled).toBe(true);
    expect(rowButton("Item 2 title", "Move down").disabled).toBe(true);
    type("Item 2 title", "Cash till");
    await click(rowButton("Item 2 title", "Move up"));
    expect(titles()).toEqual(["Cash till", "Menu"]);
    await click(button("Save"));
    expect(saved()[0][1]).toEqual([{ ...TILL, title: "Cash till" }, MENU]);
  });

  test("swaps sub-items", async () => {
    expect(rowButton("Item 1 sub-item 1 title", "Move up").disabled).toBe(true);
    await click(rowButton("Item 1 sub-item 1 title", "Move down"));
    expect(input("Item 1 sub-item 1 title").value).toBe("Cakes");
    await click(button("Save"));
    expect(saved()[0][1]).toEqual([{ ...MENU, subItems: [...MENU.subItems].reverse() }, TILL]);
  });

  test("stays within the day", async () => {
    await openDayPlan();
    // This item is stored after those of day 2.
    await click(button("Add item to Day 2"));
    await click(button("Add Day 3"));
    const lastOfDay1 = within(section(1)).getAllByRole<HTMLButtonElement>("button", { name: "Move down" });
    expect(lastOfDay1.map(({ disabled }) => disabled)).toEqual([false, true]);

    await click(lastOfDay1[0]);
    expect(titlesOfDay(1)).toEqual(["Tour", "Welcome"]);
    expect(titlesOfDay(2)).toEqual(["Bar", ""]);
  });
});

describe("removing", () => {
  test("asks first, and says how many items with progress go", async () => {
    await click(rowButton("Item 1 title", "Delete item"));
    expect(titles()).toEqual(["Till"]);
    await click(button("Save"));
    const dialog = within(await screen.findByRole("dialog", { name: "Remove items" }));
    expect(
      dialog.getByText("3 items will be removed, along with every member's progress on them. Continue?")
    ).toBeTruthy();
    await click(dialog.getByRole("button", { name: "Cancel" }));
    expect(requests).toEqual([]);
    expect(titles()).toEqual(["Till"]);

    await click(button("Save"));
    await click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Continue" }));
    expect(saved()[0][1]).toEqual([TILL]);
  });

  test("a single sub-item", async () => {
    await click(rowButton("Item 1 sub-item 1 title", "Delete item"));
    await click(button("Save"));
    const dialog = within(await screen.findByRole("dialog"));
    expect(
      dialog.getByText("1 item will be removed, along with every member's progress on it. Continue?")
    ).toBeTruthy();
    await click(dialog.getByRole("button", { name: "Continue" }));
    expect(saved()[0][1]).toEqual([{ ...MENU, subItems: [MENU.subItems[1]] }, TILL]);
  });

  test("an item that was never saved needs no question", async () => {
    await click(button("Add item"));
    type("Item 1 title", "Drinks menu");
    await click(rowButton("Item 3 title", "Delete item"));
    await click(button("Save"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(saved()[0][1]).toEqual([{ ...MENU, title: "Drinks menu" }, TILL]);
  });

  test("everything", async () => {
    await click(rowButton("Item 1 title", "Delete item"));
    await click(rowButton("Item 1 title", "Delete item"));
    expect(screen.getByText("No self-learning items yet.")).toBeTruthy();
    await click(button("Save"));
    await click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Continue" }));
    expect(saved()[0][1]).toEqual([]);
  });
});

describe("what can be saved", () => {
  const TITLE_MESSAGE = "Fill in every item and sub-item title before saving.";

  test("nothing without a change, and spaces are no change", () => {
    expect(segment("Self-learning").textContent).toBe("Self-learning2");
    expect(segment("Day plan").textContent).toBe("Day plan3");
    type("Item 2 title", "Till ");
    expect([button("Save").disabled, button("Discard").disabled]).toEqual([true, true]);

    type("Item 2 title", "Cash till");
    expect([button("Save").disabled, button("Discard").disabled]).toEqual([false, false]);
    expect(segment("Self-learning").textContent).toBe("Self-learning• edited");

    type("Item 2 title", "Till");
    expect(button("Save").disabled).toBe(true);
  });

  test("nothing while a title is empty", () => {
    type("Item 2 title", " ");
    expect(button("Save").disabled).toBe(true);
    expect(screen.getByText(TITLE_MESSAGE)).toBeTruthy();

    type("Item 2 title", "Till");
    type("Item 1 sub-item 2 title", "");
    expect(button("Save").disabled).toBe(true);
    expect(screen.getByText(TITLE_MESSAGE)).toBeTruthy();
  });

  test("nothing while it saves, also not with a double click", async () => {
    let finish = (): void => undefined;
    answerSave = async (request) => {
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
      return storeItems(request);
    };
    type("Item 2 title", "Cash till");
    const save = button("Save");
    await act(async () => {
      fireEvent.click(save);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(save.disabled).toBe(true);
    expect(button("Discard").disabled).toBe(true);
    await act(async () => finish());
    await waitFor(() => expect(messages()).toEqual(["Checklists saved"]));
    expect(requests).toHaveLength(1);
  });

  test("Discard brings the saved lists back", async () => {
    type("Item 2 title", "Cash till");
    await click(rowButton("Item 1 title", "Delete item"));
    await openDayPlan();
    await click(button("Add Day 3"));
    await click(button("Discard"));

    expect(segment("Day plan").textContent).toBe("Day plan3");
    expect(screen.queryByRole("heading", { name: /^Day 3/ })).toBeNull();
    await click(segment("Self-learning"));
    expect(titles()).toEqual(["Menu", "Till"]);
    expect(input("Item 1 sub-item 2 title").value).toBe("Cakes");
  });
});

describe("after a save", () => {
  test("a new item has its id, so the next save does not add it again", async () => {
    await click(button("Add item"));
    type("Item 3 title", "Milk");
    await click(button("Save"));
    await waitFor(() => expect(segment("Self-learning").textContent).toBe("Self-learning3"));

    type("Item 3 title", "Oat milk");
    await click(button("Save"));
    expect(saved()[1][1]).toEqual([MENU, TILL, { _id: "new-Milk", title: "Oat milk", detail: "", subItems: [] }]);
  });

  test("a failure keeps the text and does not save the other list", async () => {
    answerSave = () => {
      throw new Error("");
    };
    await openDayPlan();
    type("Item 2 title", "Long tour");
    await click(segment("Self-learning"));
    type("Item 2 title", "Cash till");
    await click(button("Save"));

    await waitFor(() => expect(messages()).toEqual(["Could not save self-learning"]));
    expect(requests).toHaveLength(1);
    expect(titles()).toEqual(["Menu", "Cash till"]);
    await waitFor(() => expect(button("Save").disabled).toBe(false));
  });

  test("a failure of the second list keeps the first one saved", async () => {
    answerSave = (request) => {
      if (request.url.endsWith("day")) throw new Error("");
      return storeItems(request);
    };
    await openDayPlan();
    type("Item 2 title", "Long tour");
    await click(segment("Self-learning"));
    type("Item 2 title", "Cash till");
    await click(button("Save"));

    await waitFor(() => expect(messages()).toEqual(["Could not save day plan"]));
    await waitFor(() => expect(segment("Self-learning").textContent).toBe("Self-learning2"));
    expect(segment("Day plan").textContent).toBe("Day plan• edited");
  });
});

test("fetching again keeps what was typed", async () => {
  type("Item 2 title", "Cash till");
  await click(button("Add item"));
  lists = { ...lists, self: { items: [...selfItems, { _id: "i3", title: "Shop", sortOrder: 2 }] } };
  await refetchAll();
  expect(titles()).toEqual(["Menu", "Cash till", ""]);
});

test("the detail can be opened and hidden while it is empty", async () => {
  expect(input("Item 1 detail").value).toBe("Read it");
  expect(screen.queryByLabelText("Item 2 detail")).toBeNull();
  await click(button("+ Add detail"));
  expect(input("Item 2 detail").value).toBe("");
  await click(button("Hide detail"));
  expect(screen.queryByLabelText("Item 2 detail")).toBeNull();

  await click(button("+ Add detail"));
  type("Item 2 detail", "Count twice");
  expect(screen.queryByRole("button", { name: "Hide detail" })).toBeNull();
});

test("the first day of an empty plan is day 1", async () => {
  cleanup();
  lists = { ...lists, day: { items: [] } };
  await renderPage(<ChecklistEditor />);
  await screen.findByLabelText("Item 1 title");
  await openDayPlan();
  expect(screen.getByText("No days yet. Add Day 1 to start the plan.")).toBeTruthy();
  await click(button("Add Day 1"));
  expect(section(1).textContent).toContain("Day 11 item");
});

test("a list that nobody changed follows the backend, next to one with changes", async () => {
  type("Item 2 title", "Cash till");
  lists = { ...lists, day: { items: [{ ...dayItems[1], title: "Hello" }] } };
  await refetchAll();
  await waitFor(() => expect(segment("Day plan").textContent).toBe("Day plan1"));
  expect(titles()).toEqual(["Menu", "Cash till"]);
  await openDayPlan();
  expect(titles()).toEqual(["Hello"]);

  await click(button("Save"));
  expect(saved().map(([url]) => url)).toEqual([`${LISTS_URL}/self`]);
});

test("a text that the backend refuses shows an error at its field, also in the other list", async () => {
  type("Item 2 title", ` ${"a".repeat(200)} `);
  type("Item 1 detail", "a".repeat(2001));
  await openDayPlan();
  await click(button("Save"));

  expect(segment("Self-learning").getAttribute("aria-selected")).toBe("true");
  expect(screen.getByText("Detail must be at most 2000 characters")).toBeTruthy();
  expect(screen.queryByText(/^Title must/)).toBeNull();
  expect(requests).toEqual([]);

  type("Item 1 detail", "Read it");
  type("Item 2 title", "a".repeat(201));
  await click(button("Save"));
  expect(await screen.findByText("Title must be at most 200 characters")).toBeTruthy();
  expect(requests).toEqual([]);
});

test("an item takes at most 50 sub-items", async () => {
  cleanup();
  const subItems = Array.from({ length: 50 }, (_, index) => ({ _id: `s${index}`, title: "Tea", sortOrder: index }));
  lists = { ...lists, self: { items: [{ _id: "i1", title: "Menu", sortOrder: 0, subItems }] } };
  await renderPage(<ChecklistEditor />);
  await screen.findByLabelText("Item 1 title");
  await click(button("Add sub-item"));
  type("Item 1 sub-item 51 title", "Tea");
  await click(button("Save"));
  expect(screen.getByText("An item can have at most 50 sub-items")).toBeTruthy();
  expect(requests).toEqual([]);
});
