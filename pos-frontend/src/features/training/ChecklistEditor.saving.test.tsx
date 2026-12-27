// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { refetchAll, renderPage } from "@/pages/renderPage.testUtils";
import ChecklistEditor from "./ChecklistEditor";
import {
  backend,
  button,
  click,
  dayItems,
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
  selfItems,
  storeItems,
  TILL,
  titles,
  type,
} from "./checklistEditor.testUtils";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

beforeEach(openEditor);
afterEach(cleanup);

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
    backend.answerSave = async (request) => {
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
    expect(backend.requests).toHaveLength(1);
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
    backend.answerSave = () => {
      throw new Error("");
    };
    await openDayPlan();
    type("Item 2 title", "Long tour");
    await click(segment("Self-learning"));
    type("Item 2 title", "Cash till");
    await click(button("Save"));

    await waitFor(() => expect(messages()).toEqual(["Could not save self-learning"]));
    expect(backend.requests).toHaveLength(1);
    expect(titles()).toEqual(["Menu", "Cash till"]);
    await waitFor(() => expect(button("Save").disabled).toBe(false));
  });

  test("a failure of the second list keeps the first one saved", async () => {
    backend.answerSave = (request) => {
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
  backend.lists = { ...backend.lists, self: { items: [...selfItems, { _id: "i3", title: "Shop", sortOrder: 2 }] } };
  await refetchAll();
  expect(titles()).toEqual(["Menu", "Cash till", ""]);
});

test("a failure to fetch again keeps the editor and what was typed", async () => {
  type("Item 2 title", "Cash till");
  backend.isBroken = true;
  await refetchAll();
  await waitFor(() => expect(backend.failures).toBe(1));
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  expect(titles()).toEqual(["Menu", "Cash till"]);
  expect(screen.queryByText("The server is away")).toBeNull();
});

test("shows the error when the lists never loaded", async () => {
  cleanup();
  backend.isBroken = true;
  await renderPage(<ChecklistEditor />);
  expect(await screen.findByText("The server is away")).toBeTruthy();
});

describe("a list that stays the same keeps its inputs and an open detail", () => {
  test("when only the other list changed on the server", async () => {
    await click(button("+ Add detail"));
    const focused = input("Item 1 title");
    focused.focus();
    backend.lists = { ...backend.lists, day: { items: [dayItems[1]] } };
    await refetchAll();
    await waitFor(() => expect(segment("Day plan").textContent).toBe("Day plan1"));
    expect(document.activeElement).toBe(focused);
    expect(input("Item 1 title")).toBe(focused);
    expect(input("Item 2 detail").value).toBe("");
  });

  test("after its own save", async () => {
    await click(button("+ Add detail"));
    type("Item 1 title", "Drinks");
    await click(button("Save"));
    await waitFor(() => expect(messages()).toEqual(["Checklists saved"]));
    await refetchAll();
    expect(button("Save").disabled).toBe(true);
    expect(titles()).toEqual(["Drinks", "Till"]);
    expect(input("Item 2 detail").value).toBe("");
  });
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
  backend.lists = { ...backend.lists, day: { items: [] } };
  await renderPage(<ChecklistEditor />);
  await screen.findByLabelText("Item 1 title");
  await openDayPlan();
  expect(screen.getByText("No days yet. Add Day 1 to start the plan.")).toBeTruthy();
  await click(button("Add Day 1"));
  expect(section(1).textContent).toContain("Day 11 item");
});

test("a list that nobody changed follows the backend, next to one with changes", async () => {
  type("Item 2 title", "Cash till");
  backend.lists = { ...backend.lists, day: { items: [{ ...dayItems[1], title: "Hello" }] } };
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
  expect(backend.requests).toEqual([]);

  type("Item 1 detail", "Read it");
  type("Item 2 title", "a".repeat(201));
  await click(button("Save"));
  expect(await screen.findByText("Title must be at most 200 characters")).toBeTruthy();
  expect(backend.requests).toEqual([]);
});

test("an item takes at most 50 sub-items", async () => {
  cleanup();
  const subItems = Array.from({ length: 50 }, (_, index) => ({ _id: `s${index}`, title: "Tea", sortOrder: index }));
  backend.lists = { ...backend.lists, self: { items: [{ _id: "i1", title: "Menu", sortOrder: 0, subItems }] } };
  await renderPage(<ChecklistEditor />);
  await screen.findByLabelText("Item 1 title");
  await click(button("Add sub-item"));
  type("Item 1 sub-item 51 title", "Tea");
  await click(button("Save"));
  expect(screen.getByText("An item can have at most 50 sub-items")).toBeTruthy();
  expect(backend.requests).toEqual([]);
});
