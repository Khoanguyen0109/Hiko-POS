// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { enqueueSnackbar } from "notistack";
import { afterEach, expect, test, vi } from "vitest";
import { USER_ROLE } from "@/constants/roles";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";
import type { ApiRequest } from "@/pages/renderPage.testUtils";
import Docs from "./Docs";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
vi.mock("../components/docs/DocsEditor", () => ({ default: (): null => null }));

let changes: Pick<ApiRequest, "method" | "url">[];

const tree = [
  {
    _id: "folder-1",
    type: "folder",
    title: "Drinks",
    children: [
      { _id: "doc-published", type: "doc", title: "Matcha", status: "published", content: "Published text" },
      { _id: "doc-draft", type: "doc", title: "Oolong", status: "draft", content: "Draft text" },
    ],
  },
];

const docs: Record<string, object> = {
  "doc-published": { _id: "doc-published", type: "doc", title: "Matcha", status: "published", content: "Published text" },
  "doc-draft": { _id: "doc-draft", type: "doc", title: "Oolong", status: "draft", content: "Draft text" },
};

const startBackend = (): void => {
  changes = [];
  answerRequests(({ method, url }) => {
    if (url === "/api/docs/tree") return tree;
    if (method === "get" && url.startsWith("/api/docs/")) {
      const id = url.split("/").pop() as string;
      return docs[id];
    }
    changes.push({ method, url });
    return {};
  });
};

const open = async (role: string, address: string): Promise<void> => {
  await renderPage(<Docs />, { role: role as never, path: "/docs/:docId?", address });
  await screen.findByRole("button", { name: "Drinks" });
};

afterEach(() => {
  cleanup();
  vi.mocked(enqueueSnackbar).mockReset();
});

test("a plain user reading a published document sees it, read-only, with no admin controls", async () => {
  startBackend();
  await open(USER_ROLE.USER, "/docs/doc-published");
  await waitFor(() => expect(screen.queryByText("Document not found")).toBeNull());
  expect(document.querySelector(".docs-viewer")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Save Draft" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Folder" })).toBeNull();
});

test("a plain user opening a draft document is told it is not available", async () => {
  startBackend();
  await open(USER_ROLE.USER, "/docs/doc-draft");
  expect(await screen.findByText("This document is not available.")).toBeTruthy();
  expect(document.querySelector(".docs-viewer")).toBeNull();
});

test("an admin sees the editor for any document, published or not", async () => {
  startBackend();
  await open(USER_ROLE.ADMIN, "/docs/doc-draft");
  expect((await screen.findAllByText("Draft")).length).toBeGreaterThan(0);
  expect(screen.getByRole("button", { name: "Publish" })).toBeTruthy();
});

test("deleting the selected folder asks for confirmation, then deletes it and its documents", async () => {
  startBackend();
  await open(USER_ROLE.ADMIN, "/docs");
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Drinks" }));
  });
  await act(async () => {
    fireEvent.click(screen.getAllByRole("button", { name: "Delete folder" })[0]);
  });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  });
  await waitFor(() => expect(changes).toEqual([{ method: "delete", url: "/api/docs/folder-1" }]));
  expect(enqueueSnackbar).toHaveBeenCalledWith("Folder deleted", expect.objectContaining({ variant: "success" }));
});
