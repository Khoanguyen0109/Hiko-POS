// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { forwardRef, useImperativeHandle, useRef } from "react";
import type { ComponentType } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { axiosWrapper } from "@/https/axiosWrapper";
import Docs from "./Docs";
import { answerRequests, refetchAll, renderPage } from "./renderPage.testUtils";

interface EditorProps {
  content: string;
  onChange: (content: string) => void;
}

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
// A text field for the rich text editor, with the same contract.
vi.mock("../components/docs/DocsEditor", () => ({
  default: forwardRef<{ getHTML: () => string }, EditorProps>(function Editor({ content, onChange }, ref) {
    const field = useRef<HTMLTextAreaElement>(null);
    useImperativeHandle(ref, () => ({ getHTML: () => field.current?.value ?? "" }));
    return <textarea ref={field} aria-label="Content" value={content} onChange={(event) => onChange(event.target.value)} />;
  }),
}));

interface Doc {
  _id: string;
  type: "doc";
  title: string;
  content: string;
  status: string;
}

const originalAdapter = axiosWrapper.defaults.adapter;
let docs: Record<string, Doc>;
let saves: unknown[];
/** Runs before a save is answered; may wait or throw. */
let beforeSaveAnswer: () => Promise<void> | void;
let failReads: boolean;

const createDoc = (_id: string, title: string): Doc => ({ _id, type: "doc", title, content: `${title} text`, status: "draft" });

beforeEach(() => {
  docs = { d1: createDoc("d1", "Matcha"), d2: createDoc("d2", "Latte") };
  saves = [];
  beforeSaveAnswer = () => undefined;
  failReads = false;
  answerRequests(async ({ method, url, body }) => {
    if (url === "/api/docs/tree") return Object.values(docs).map((doc) => ({ ...doc, children: [] }));
    const [, id, action] = /^\/api\/docs\/(\w+)(?:\/(\w+))?$/.exec(url) ?? [];
    if (!docs[id]) return undefined;
    if (method === "get") {
      if (failReads) throw new Error("offline");
    } else if (action) {
      docs[id] = { ...docs[id], status: action === "publish" ? "published" : "draft" };
    } else {
      saves.push(body);
      docs[id] = { ...docs[id], ...(body as Partial<Doc>) };
      await beforeSaveAnswer();
    }
    return { ...docs[id] };
  });
});

afterEach(() => {
  cleanup();
  axiosWrapper.defaults.adapter = originalAdapter;
  localStorage.clear();
});

/** Lets the requests finish. In rounds, because React starts the next ones only at the end of an `act`. */
const settle = async (): Promise<void> => {
  for (let round = 0; round < 6; round += 1) {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 5)));
  }
};

const openDoc = async (): Promise<void> => {
  const Page = Docs as ComponentType;
  await renderPage(<Page />, { path: "/docs/:docId?", address: "/docs/d1" });
  await settle();
  expect(content()).toBe("Matcha text");
};

const field = (): HTMLTextAreaElement => screen.getByLabelText("Content");
const content = (): string => field().value;
const type = (text: string): void => {
  fireEvent.change(field(), { target: { value: text } });
};
const saveButton = (): HTMLButtonElement => screen.getByRole("button", { name: "Save Draft" });
const click = async (element: HTMLElement): Promise<void> => {
  fireEvent.click(element);
  await settle();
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
  docs.d1.content = "Changed elsewhere";
  await refetchAll();
  await settle();
  expect(content()).toBe("Changed elsewhere");

  type("Mine");
  docs.d1.content = "Changed again";
  await refetchAll();
  await settle();
  expect(content()).toBe("Mine");
  expect(saveButton().disabled).toBe(false);
});

test("a failed save, which fetches the document again, keeps the text as unsaved", async () => {
  await openDoc();
  type("Mine");
  beforeSaveAnswer = () => {
    docs.d1.content = "Older text";
    throw new Error("too slow");
  };
  await click(saveButton());
  expect(content()).toBe("Mine");
  expect(saveButton().disabled).toBe(false);

  beforeSaveAnswer = () => undefined;
  await click(saveButton());
  expect(saves).toEqual([
    { title: "Matcha", content: "Mine" },
    { title: "Matcha", content: "Mine" },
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
  expect(saves.at(-1)).toEqual({ title: "Matcha", content: "First and second" });
  expect(saveButton().disabled).toBe(true);
});

test("after a save the version of the server is shown, or the saved text when it cannot be fetched", async () => {
  await openDoc();
  type("Mine");
  beforeSaveAnswer = () => {
    docs.d1.content = "Mine, cleaned by the server";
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
  expect(saves).toEqual([{ title: "Matcha", content: "Mine" }]);

  await click(screen.getByText("Matcha"));
  expect(content()).toBe("Mine");
  expect(saveButton().disabled).toBe(true);
});

test("a rename keeps the unsaved text, and the next save does not undo it", async () => {
  await openDoc();
  type("Mine");
  await click(screen.getByRole("button", { name: "Rename" }));
  const dialog = screen.getByRole("dialog", { name: "Rename Document" });
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "Matcha latte" } });
  await click(within(dialog).getByRole("button", { name: "Save" }));
  expect(content()).toBe("Mine");

  await click(saveButton());
  await waitFor(() => expect(saves.at(-1)).toEqual({ title: "Matcha latte", content: "Mine" }));
});
