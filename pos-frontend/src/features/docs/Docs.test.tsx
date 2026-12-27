// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { enqueueSnackbar } from "notistack";
import type { ComponentType, ReactElement } from "react";
import { useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { axiosWrapper } from "@/https/axiosWrapper";
import Docs from "./Docs";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";
import type { ApiRequest } from "@/pages/renderPage.testUtils";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
vi.mock("../components/docs/DocsEditor", () => ({ default: () => null }));

const originalAdapter = axiosWrapper.defaults.adapter;
const Page = Docs as ComponentType;
/** Every request that changes something. */
let changes: Pick<ApiRequest, "method" | "url" | "body">[];
let failChanges: boolean;

const Path = (): ReactElement => <output>{useLocation().pathname}</output>;

const click = async (button: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(button);
  });
};

const dialog = (name: string): HTMLElement => screen.getByRole("dialog", { name });

/** Types a title in the dialog and submits it. */
const submit = async (name: string, title: string, button: string): Promise<void> => {
  fireEvent.change(within(dialog(name)).getByRole("textbox"), { target: { value: title } });
  await click(within(dialog(name)).getByRole("button", { name: button }));
};

beforeEach(async () => {
  changes = [];
  failChanges = false;
  let folderTitle = "Drinks";
  answerRequests(({ method, url, body }) => {
    const folder = { _id: "folder-1", type: "folder", title: folderTitle, children: [] };
    if (url === "/api/docs/tree") return [folder];
    if (method === "get") return undefined;
    changes.push({ method, url, body });
    if (failChanges) throw new Error("Title is taken");
    if (method === "post") return { _id: "doc-1", type: "doc", ...(body as object) };
    folderTitle = (body as { title: string }).title;
    return { ...folder, title: folderTitle };
  });
  const page = (
    <>
      <Path />
      <Page />
    </>
  );
  await renderPage(page, { path: "/docs/:docId?", address: "/docs" });
  await screen.findByRole("button", { name: "Drinks" });
});

afterEach(() => {
  cleanup();
  axiosWrapper.defaults.adapter = originalAdapter;
  localStorage.clear();
  vi.mocked(enqueueSnackbar).mockReset();
});

test("a failed create keeps the form open", async () => {
  failChanges = true;
  await click(screen.getByRole("button", { name: "Folder" }));
  await submit("New Folder", "Recipes", "Create Folder");

  const alert = await within(dialog("New Folder")).findByRole("alert");
  expect(alert.textContent).toBe("Title is taken");
  expect(changes).toEqual([{ method: "post", url: "/api/docs/folder", body: { title: "Recipes", parentId: null } }]);
  expect(within(dialog("New Folder")).getByRole<HTMLInputElement>("textbox").value).toBe("Recipes");
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Title is taken", { variant: "error" });
});

test("creating a document in a folder opens it", async () => {
  await click(screen.getByRole("button", { name: "Drinks" }));
  await click(screen.getByRole("button", { name: "Document" }));
  await submit("New Document", "Matcha latte", "Create Document");

  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(changes).toEqual([
    { method: "post", url: "/api/docs", body: { title: "Matcha latte", parentId: "folder-1", content: "" } },
  ]);
  expect(screen.getByRole("status").textContent).toBe("/docs/doc-1");
});

test("renaming the selected folder updates its title", async () => {
  await click(screen.getByRole("button", { name: "Drinks" }));
  // The first button is that of the selected folder, the second is in its row.
  await click(screen.getAllByRole("button", { name: "Rename folder" })[0]);
  await submit("Rename Folder", "Hot drinks", "Save");

  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(changes).toEqual([{ method: "put", url: "/api/docs/folder-1", body: { title: "Hot drinks" } }]);
  await click(screen.getByRole("button", { name: "Folder" }));
  expect(within(dialog("New Folder")).getByText("Hot drinks")).toBeTruthy();
});
