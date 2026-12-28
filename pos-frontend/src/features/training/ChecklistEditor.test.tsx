// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  backend,
  BAR,
  button,
  click,
  input,
  LISTS_URL,
  MENU,
  messages,
  openDayPlan,
  openEditor,
  rowButton,
  saved,
  section,
  segment,
  TILL,
  titles,
  titlesOfDay,
  TOUR,
  type,
  WELCOME,
} from "./checklistEditor.testUtils";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

beforeEach(openEditor);
afterEach(cleanup);

describe("the request", () => {
  test("has every item in its order, trimmed, with only the changed list", async () => {
    type("Item 2 title", "  Cash till ");
    await click(button("Save"));

    expect(backend.requests.map(({ method }) => method)).toEqual(["put"]);
    expect(saved()).toEqual([[`${LISTS_URL}/self`, [MENU, { ...TILL, title: "Cash till" }]]]);
    expect(Object.keys(backend.requests[0].body as object)).toEqual(["items"]);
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
    // This item of day 1 is stored after the one of day 2.
    await click(button("Add item to Day 1"));
    fireEvent.change(within(section(1)).getByLabelText("Item 3 title"), { target: { value: "Lunch" } });
    const moveDown = within(section(1)).getAllByRole<HTMLButtonElement>("button", { name: "Move down" });
    expect(moveDown.map(({ disabled }) => disabled)).toEqual([false, false, true]);

    await click(moveDown[1]);
    expect(titlesOfDay(1)).toEqual(["Welcome", "Lunch", "Tour"]);
    expect(titlesOfDay(2)).toEqual(["Bar"]);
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
    expect(backend.requests).toEqual([]);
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
