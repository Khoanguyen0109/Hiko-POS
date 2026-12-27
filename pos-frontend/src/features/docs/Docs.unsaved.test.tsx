// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { Editor } from "@tiptap/react";
import { enqueueSnackbar } from "notistack";
import type { ComponentType } from "react";
import { Link, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { axiosWrapper } from "@/https/axiosWrapper";
import { removeUser } from "@/redux/slices/userSlice";
import store from "@/redux/store";
import Docs from "./Docs";
import { findEditor } from "./docsEditor.testUtils";
import { answerRequests, refetchAll, renderPage } from "@/pages/renderPage.testUtils";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

interface Doc {
  _id: string;
  type: "doc";
  title: string;
  content: string;
  status: string;
  updatedAt: string;
}

const originalAdapter = axiosWrapper.defaults.adapter;
let docs: Record<string, Doc>;
let saves: unknown[];
/** Runs before a save is answered; may wait or throw. */
let beforeSaveAnswer: () => Promise<void> | void;
let failReads: boolean;
/** Runs before a document is answered. */
let beforeReadAnswer: () => Promise<void> | void;
let beforeTreeAnswer: () => Promise<void> | void;

const createDoc = (_id: string, title: string): Doc => ({
  _id,
  type: "doc",
  title,
  content: `<p>${title} text</p>`,
  status: "draft",
  updatedAt: new Date(1).toISOString(),
});

let version: number;
/** Changes a document on the server, which also gives it a new `updatedAt`. */
const change = (id: string, changes: Partial<Doc>): void => {
  version += 1;
  docs[id] = { ...docs[id], ...changes, updatedAt: new Date(version).toISOString() };
};

beforeEach(() => {
  docs = { d1: createDoc("d1", "Matcha"), d2: createDoc("d2", "Latte") };
  saves = [];
  beforeSaveAnswer = () => undefined;
  failReads = false;
  beforeReadAnswer = () => undefined;
  beforeTreeAnswer = () => undefined;
  version = 1;
  answerRequests(async ({ method, url, body }) => {
    if (url === "/api/docs/tree") {
      await beforeTreeAnswer();
      return Object.values(docs).map((doc) => ({ ...doc, children: [] }));
    }
    const [, id, action] = /^\/api\/docs\/(\w+)(?:\/(\w+))?$/.exec(url) ?? [];
    if (!docs[id]) return undefined;
    if (method === "delete") return { _id: id };
    if (method === "get") {
      const read = { ...docs[id] };
      await beforeReadAnswer();
      if (failReads) throw new Error("offline");
      return read;
    } else if (action) {
      change(id, { status: action === "publish" ? "published" : "draft" });
    } else {
      saves.push(body);
      change(id, body as Partial<Doc>);
      await beforeSaveAnswer();
    }
    return { ...docs[id] };
  });
});

afterEach(() => {
  cleanup();
  axiosWrapper.defaults.adapter = originalAdapter;
  localStorage.clear();
  vi.useRealTimers();
});

/** Lets the requests finish. In rounds, because React starts the next ones only at the end of an `act`. */
const settle = async (): Promise<void> => {
  for (let round = 0; round < 6; round += 1) {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 5)));
  }
};

const openDoc = async (): Promise<void> => {
  const Page = Docs as ComponentType;
  const page = (
    <>
      <Link to="/elsewhere">Leave</Link>
      <Link to="/docs/d1">Return</Link>
      <Routes>
        <Route path="docs/:docId?" element={<Page />} />
        <Route path="*" element={null} />
      </Routes>
    </>
  );
  await renderPage(page, { path: "*", address: "/docs/d1" });
  await settle();
  expect(content()).toBe("Matcha text");
};

const editor = (): Editor => {
  const shown = findEditor();
  if (!shown) throw new Error("There is no editor");
  return shown;
};
const content = (): string => editor().getText();
/** Replaces the whole text, as a user can. */
const type = (text: string): void => {
  act(() => void editor().chain().selectAll().insertContent(text).run());
};
const saveButton = (): HTMLButtonElement => screen.getByRole("button", { name: "Save Draft" });
const click = async (element: HTMLElement): Promise<void> => {
  fireEvent.click(element);
  await settle();
};

const rename = async (title: string): Promise<void> => {
  await click(screen.getByRole("button", { name: "Rename" }));
  const dialog = screen.getByRole("dialog", { name: "Rename Document" });
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: title } });
  await click(within(dialog).getByRole("button", { name: "Save" }));
};

/** Makes the next save wait. Returns a function that lets it be answered. */
const holdSave = (): (() => Promise<void>) => {
  let answer: () => void = () => undefined;
  beforeSaveAnswer = () => new Promise((resolve) => (answer = resolve));
  return async () => {
    beforeSaveAnswer = () => undefined;
    answer();
    await settle();
  };
};

test("a refetch leaves unsaved text alone, and shows a change from elsewhere when there is none", async () => {
  await openDoc();
  change("d1", { content: "<p>Changed elsewhere</p>" });
  await refetchAll();
  await settle();
  expect(content()).toBe("Changed elsewhere");

  type("Mine");
  change("d1", { content: "<p>Changed again</p>" });
  await refetchAll();
  await settle();
  expect(content()).toBe("Mine");
  expect(saveButton().disabled).toBe(false);
});

test("a failed save, which fetches the document again, keeps the text as unsaved", async () => {
  await openDoc();
  type("Mine");
  beforeSaveAnswer = () => {
    change("d1", { content: "<p>Older text</p>" });
    throw new Error("too slow");
  };
  await click(saveButton());
  expect(content()).toBe("Mine");
  expect(saveButton().disabled).toBe(false);

  beforeSaveAnswer = () => undefined;
  await click(saveButton());
  expect(saves).toEqual([
    { content: "<p>Mine</p>" },
    { content: "<p>Mine</p>" },
  ]);
  expect(content()).toBe("Mine");
  expect(saveButton().disabled).toBe(true);
});

test("text typed while a save runs stays, and is unsaved", async () => {
  await openDoc();
  type("First");
  const answerSave = holdSave();
  await click(saveButton());
  type("First and second");
  await answerSave();

  expect(content()).toBe("First and second");
  expect(saveButton().disabled).toBe(false);
  await click(saveButton());
  expect(saves.at(-1)).toEqual({ content: "<p>First and second</p>" });
  expect(saveButton().disabled).toBe(true);
});

test("after a save the version of the server is shown, or the saved text when it cannot be fetched", async () => {
  await openDoc();
  type("Mine");
  beforeSaveAnswer = () => {
    change("d1", { content: "<p>Mine, cleaned by the server</p>" });
  };
  await click(saveButton());
  expect(content()).toBe("Mine, cleaned by the server");

  type("Mine again");
  beforeSaveAnswer = () => {
    failReads = true;
  };
  await click(saveButton());
  expect(content()).toBe("Mine again");
  expect(saveButton().disabled).toBe(true);
});

test("text typed while publishing or before unpublishing stays, and is unsaved", async () => {
  await openDoc();
  const answerSave = holdSave();
  await click(screen.getByRole("button", { name: "Publish" }));
  type("Typed meanwhile");
  await answerSave();
  expect(docs.d1.status).toBe("published");
  expect(content()).toBe("Typed meanwhile");

  await click(screen.getByRole("button", { name: "Unpublish" }));
  expect(docs.d1.status).toBe("draft");
  expect(content()).toBe("Typed meanwhile");
  expect(saveButton().disabled).toBe(false);
});

test("opening another document shows that one, and saves the text that was typed", async () => {
  await openDoc();
  type("Mine");
  await click(screen.getByText("Latte"));
  expect(content()).toBe("Latte text");
  expect(saves).toEqual([{ content: "<p>Mine</p>" }]);

  await click(screen.getByText("Matcha"));
  expect(content()).toBe("Mine");
  expect(saveButton().disabled).toBe(true);
});

test("a rename keeps the unsaved text, and the next save does not undo it", async () => {
  await openDoc();
  type("Mine");
  await rename("Matcha latte");
  expect(content()).toBe("Mine");

  await click(saveButton());
  await waitFor(() => expect(saves.at(-1)).toEqual({ content: "<p>Mine</p>" }));
});

/** Makes the documents wait. Returns a function that lets them be answered. */
const holdReads = (): (() => Promise<void>) => {
  const answers: (() => void)[] = [];
  beforeReadAnswer = () => new Promise((resolve) => answers.push(resolve));
  return async () => {
    beforeReadAnswer = () => undefined;
    answers.forEach((answer) => answer());
    await settle();
  };
};

const leave = (): Promise<void> => click(screen.getByText("Leave"));

describe("leaving", () => {
  test("text typed while a save ran is saved, also when the document is fetched after the tree", async () => {
    await openDoc();
    type("First");
    const answerSave = holdSave();
    await click(saveButton());
    type("First and second");
    const answerReads = holdReads();
    await answerSave();
    await answerReads();

    await leave();
    expect(saves.at(-1)).toEqual({ content: "<p>First and second</p>" });
    expect(saves).toHaveLength(2);
  });

  test.each(["Unpublish", "Publish"])("text typed around %s is saved", async (action) => {
    if (action === "Unpublish") change("d1", { status: "published" });
    await openDoc();
    const answerSave = holdSave();
    if (action === "Unpublish") type("Mine");
    await click(screen.getByRole("button", { name: action }));
    if (action === "Publish") type("Mine");
    await answerSave();

    await leave();
    expect(saves.at(-1)).toEqual({ content: "<p>Mine</p>" });
  });

  test("a rename does not lose the text", async () => {
    await openDoc();
    type("Mine");
    await rename("Matcha latte");
    await leave();
    expect(saves.at(-1)).toEqual({ content: "<p>Mine</p>" });
  });

  test("a document that the user emptied is saved as empty", async () => {
    await openDoc();
    act(() => void editor().commands.clearContent(true));
    await leave();
    expect(saves).toEqual([{ content: "<p></p>" }]);
  });

  test("without changes nothing is saved, also when undo is used right after opening", async () => {
    await openDoc();
    act(() => void editor().commands.undo());
    expect(content()).toBe("Matcha text");
    await leave();
    expect(saves).toEqual([]);
  });
});

test("switching between loaded documents saves only the text of the first", async () => {
  await openDoc();
  await click(screen.getByText("Latte"));
  await click(screen.getByText("Matcha"));
  type("Mine");
  await click(screen.getByText("Latte"));
  expect(content()).toBe("Latte text");
  await leave();
  expect(saves).toEqual([{ content: "<p>Mine</p>" }]);
  expect(docs.d2.content).toBe("<p>Latte text</p>");
});

test("a document that is opened again has its text while it is fetched, and then takes the newer one", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  await openDoc();
  await click(screen.getByText("Latte"));
  // RTK Query fetches a document that it still has again after 30 seconds.
  vi.setSystemTime(Date.now() + 40_000);
  change("d1", { content: "<p>From elsewhere</p>" });
  const answerReads = holdReads();
  await click(screen.getByText("Matcha"));
  expect(content()).toBe("Matcha text");

  await answerReads();
  expect(content()).toBe("From elsewhere");
  await leave();
  expect(saves).toEqual([]);
});

test("a deleted document is not saved when it closes", async () => {
  await openDoc();
  type("Mine");
  await click(screen.getByRole("button", { name: "Delete" }));
  await click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
  expect(screen.getByText("Select a document from the tree")).toBeDefined();
  expect(saves).toEqual([]);
});

test("the cursor and the editor stay in place during a save", async () => {
  await openDoc();
  type("One two three");
  const before = editor();
  act(() => void before.commands.setTextSelection(4));
  await click(saveButton());

  expect(saveButton().disabled).toBe(true);
  expect(editor() === before).toBe(true);
  expect(editor().state.selection.from).toBe(4);
});

test("a rename that is answered after another document was opened leaves that one alone", async () => {
  await openDoc();
  const answerRename = holdSave();
  await rename("Matcha latte");
  await click(screen.getByText("Latte"));
  await answerRename();
  expect(screen.getByDisplayValue("Latte")).toBeDefined();
  type("Mine");
  await leave();
  expect(saves.at(-1)).toEqual({ content: "<p>Mine</p>" });
});

const comeBack = (): Promise<void> => click(screen.getByText("Return"));
/** Adds to the end, unlike `type`. */
const add = (text: string): void => {
  act(() => void editor().commands.insertContentAt(editor().state.doc.content.size - 1, text));
};

describe("an outdated version of the server", () => {
  test("is not shown to a user who comes back before the save on leaving is answered", async () => {
    await openDoc();
    add(" ONE");
    const answerSave = holdSave();
    await leave();
    await comeBack();
    expect(content()).toBe("Matcha text ONE");
    add(" TWO");
    await answerSave();
    await click(saveButton());

    expect(docs.d1.content).toBe("<p>Matcha text ONE TWO</p>");
  });

  test("does not replace the text of a later save when its read ends after that", async () => {
    await openDoc();
    add(" ONE");
    const answerReads = holdReads();
    // RTK Query does not fetch the document again while the tree is still being fetched.
    let answerTree: () => void = () => undefined;
    beforeTreeAnswer = () => new Promise((resolve) => (answerTree = resolve));
    await click(saveButton());
    add(" TWO");
    await click(saveButton());
    await answerReads();
    expect(content()).toBe("Matcha text ONE TWO");
    add(" THREE");
    beforeTreeAnswer = () => undefined;
    answerTree();
    await click(saveButton());

    expect(docs.d1.content).toBe("<p>Matcha text ONE TWO THREE</p>");
  });
});

test("a second save waits for the first, so that they cannot take effect in reverse", async () => {
  await openDoc();
  add(" ONE");
  const answerSave = holdSave();
  await click(saveButton());
  add(" TWO");
  await leave();
  expect(saves).toHaveLength(1);
  await answerSave();
  expect(saves).toEqual([{ content: "<p>Matcha text ONE</p>" }, { content: "<p>Matcha text ONE TWO</p>" }]);
});

test("text whose save on leaving failed is still unsaved after coming back, and the user is told", async () => {
  await openDoc();
  add(" ONE");
  beforeSaveAnswer = () => {
    change("d1", { content: "<p>Matcha text</p>" });
    throw new Error("Too slow");
  };
  await leave();
  expect(enqueueSnackbar).toHaveBeenCalledWith("Too slow", { variant: "error" });

  beforeSaveAnswer = () => undefined;
  await comeBack();
  expect(content()).toBe("Matcha text ONE");
  await click(saveButton());
  expect(docs.d1.content).toBe("<p>Matcha text ONE</p>");
  expect(saveButton().disabled).toBe(true);
});

test("a save sends only what the user changed, so a new title from elsewhere stays", async () => {
  await openDoc();
  add(" ONE");
  change("d1", { title: "Matcha from elsewhere" });
  await click(saveButton());
  expect(docs.d1).toMatchObject({ title: "Matcha from elsewhere", content: "<p>Matcha text ONE</p>" });
  expect(screen.getByDisplayValue("Matcha from elsewhere")).toBeDefined();
});

test("unsaved text does not stay for the next user", async () => {
  await openDoc();
  type("Mine");
  act(() => void store.dispatch(removeUser()));
  expect(store.getState().docDrafts.drafts).toEqual({});
});

test.each([
  ["replaced everything", type],
  ["added at the end", add],
])("undo does not go back past a version from the server, after the user %s", async (_name, enter) => {
  await openDoc();
  enter(" Mine");
  await click(saveButton());
  change("d1", { content: "<p>From elsewhere</p>" });
  await refetchAll();
  await settle();
  expect(content()).toBe("From elsewhere");

  act(() => void editor().commands.undo());
  expect(content()).toBe("From elsewhere");
  add(" and mine");
  act(() => void editor().commands.undo());
  expect(content()).toBe("From elsewhere");
  act(() => void editor().commands.redo());
  expect(content()).toBe("From elsewhere and mine");
});
