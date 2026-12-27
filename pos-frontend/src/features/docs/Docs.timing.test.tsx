// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import type { ComponentType } from "react";
import { Link, Route, Routes } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import { axiosWrapper } from "@/https/axiosWrapper";
import Docs from "./Docs";
import { findEditor } from "./docsEditor.testUtils";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

const STEPS = 14;
const MAX_DELAY_MS = 40;
/** Hundreds were run while this was written. For a change to the rule, run more: one takes about half a second. */
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const originalAdapter = axiosWrapper.defaults.adapter;

afterEach(() => {
  cleanup();
  axiosWrapper.defaults.adapter = originalAdapter;
  localStorage.clear();
});

/** Mulberry32: random numbers from 0 to 1 that are the same for each seed. */
const createRandom = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
};

const wait = (ms: number): Promise<void> => act(async () => new Promise((resolve) => setTimeout(resolve, ms)));

interface Doc {
  _id: string;
  title: string;
  content: string;
  status: string;
  updatedAt: string;
}

interface Server {
  docs: Record<string, Doc>;
  log: string[];
  isIdle: () => boolean;
  /** Part of the requests that save text or publish. Some of them take effect all the same. */
  failureRate: number;
}

/** Reads and writes take effect at a random time between the request and its answer. */
const createServer = (random: () => number, failureRate: number): Server => {
  const createDoc = (_id: string, title: string): Doc => ({
    _id,
    title,
    content: "<p>start</p>",
    status: "draft",
    updatedAt: new Date(0).toISOString(),
  });
  const docs: Record<string, Doc> = { d1: createDoc("d1", "Matcha"), d2: createDoc("d2", "Latte") };
  const log: string[] = [];
  let version = 0;
  let running = 0;
  const delay = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, random() * MAX_DELAY_MS));

  const server: Server = { docs, log, failureRate, isIdle: () => running === 0 };

  answerRequests(async ({ method, url, body }) => {
    running += 1;
    const name = `${method} ${url} ${JSON.stringify(body) ?? ""}`;
    log.push(`sent ${name}`);
    await delay();
    const [, id, action] = /^\/api\/docs\/(d\d)(?:\/(\w+))?$/.exec(url) ?? [];
    const canFail = Boolean(action) || (method === "put" && "content" in (body as object));
    const isFailure = canFail && random() < server.failureRate;
    if (id && method !== "get" && !(isFailure && random() < 0.5)) {
      version += 1;
      const status = action === "publish" ? "published" : "draft";
      const changes = action ? { status } : (body as Partial<Doc>);
      docs[id] = { ...docs[id], ...changes, updatedAt: new Date(version).toISOString() };
    }
    const nodes = Object.values(docs).map((doc) => ({ ...doc, type: "doc", children: [] }));
    const answer = id ? { ...docs[id], type: "doc" } : nodes;
    log.push(`done ${name}`);
    await delay();
    log.push(`answered ${name} ${id ? JSON.stringify([docs[id].title, docs[id].content]) : ""}`);
    running -= 1;
    if (isFailure) {
      log.push(`failed ${name}`);
      throw new Error("offline");
    }
    return answer;
  });
  return server;
};

const Page = Docs as ComponentType;
const PageWithLinks = (
  <>
    <Link to="/elsewhere">Leave</Link>
    <Link to="/docs/d1">Return to the first</Link>
    <Link to="/docs/d2">Return to the second</Link>
    <Routes>
      <Route path="docs/:docId?" element={<Page />} />
      <Route path="*" element={null} />
    </Routes>
  </>
);

const clickText = (text: string): void => {
  fireEvent.click(screen.getByText(text));
};
/** Buttons of a document that is not shown yet, or that a running save disables, are left out. */
const clickButton = (name: string): void => {
  const button = screen.queryByRole<HTMLButtonElement>("button", { name });
  if (button && !button.disabled) fireEvent.click(button);
};

/** One visit in random order and with random pauses. Gives what the user entered, and what the server has. */
const run = async (seed: number): Promise<{ entered: unknown; saved: unknown; log: string[] }> => {
  const random = createRandom(seed);
  // Every second visit has a bad connection.
  const server = createServer(random, seed % 2 === 0 ? 0.35 : 0);
  const { log } = server;
  const words: Record<string, string[]> = { d1: [], d2: [] };
  const titles: Record<string, string> = { d1: "Matcha", d2: "Latte" };
  let open = "d1";
  let count = 0;

  const type = (): void => {
    const editor = findEditor();
    if (!editor) return;
    count += 1;
    words[open].push(`w${count}`);
    act(() => void editor.commands.insertContentAt(editor.state.doc.content.size - 1, ` w${count}`));
  };
  const typeTitle = (): void => {
    const field = screen.queryByRole("dialog") ? null : screen.queryByDisplayValue(/^(Matcha|Latte|Title \d+)$/);
    if (!field) return;
    count += 1;
    titles[open] = `Title ${count}`;
    fireEvent.change(field, { target: { value: titles[open] } });
  };
  const rename = (): void => {
    const button = screen.queryByRole("button", { name: "Rename" });
    if (!button || screen.queryByRole("dialog")) return;
    fireEvent.click(button);
    const dialog = screen.getByRole("dialog", { name: "Rename Document" });
    const submit = within(dialog).getByRole<HTMLButtonElement>("button", { name: "Save" });
    if (submit.disabled) {
      // The form waits for the title that was saved just before.
      fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
      return;
    }
    count += 1;
    titles[open] = `Title ${count}`;
    fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: titles[open] } });
    fireEvent.click(submit);
  };
  const goTo = (id: string): void => {
    clickText(id === "d1" ? "Return to the first" : "Return to the second");
    open = id;
  };
  const actions: [name: string, action: () => void][] = [
    ["type", type],
    ["type", type],
    ["type", type],
    ["type a title", typeTitle],
    ["save", () => clickButton("Save Draft")],
    ["save", () => clickButton("Save Draft")],
    ["leave", () => clickText("Leave")],
    ["leave and return", () => (clickText("Leave"), goTo(open))],
    ["go to d1", () => goTo("d1")],
    ["go to d2", () => goTo("d2")],
    ["rename", rename],
    ["publish", () => clickButton("Publish")],
    ["unpublish", () => clickButton("Unpublish")],
  ];

  await renderPage(PageWithLinks, { path: "*", address: "/docs/d1" });
  await wait(100);
  for (let step = 0; step < STEPS; step += 1) {
    const [name, action] = actions[Math.floor(random() * actions.length)];
    action();
    log.push(`-- ${name} in ${open}: ${findEditor()?.getText() ?? "no editor"}`);
    // Often faster than the server.
    await wait(random() < 0.4 ? 0 : random() * MAX_DELAY_MS);
  }

  const settle = async (): Promise<void> => {
    do await wait(20);
    while (!server.isIdle());
  };
  clickText("Leave");
  await settle();
  // What could not be saved is still there when the user comes back.
  server.failureRate = 0;
  for (const id of ["d1", "d2"]) {
    goTo(id);
    await settle();
    clickText("Leave");
    await settle();
  }
  cleanup();
  const { d1, d2 } = server.docs;
  const textOf = (id: string): string => `<p>${["start", ...words[id]].join(" ")}</p>`;
  return {
    log,
    entered: { d1: [titles.d1, textOf("d1")], d2: [titles.d2, textOf("d2")] },
    saved: { d1: [d1.title, d1.content], d2: [d2.title, d2.content] },
  };
};

test.each(SEEDS)("the server has everything that was typed, whatever the order of the answers (seed %i)", async (seed) => {
  const { entered, saved, log } = await run(seed);
  expect(saved, log.join("\n")).toEqual(entered);
});
