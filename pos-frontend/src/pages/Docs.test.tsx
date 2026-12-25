// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { ReactElement } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import Docs from "./Docs";

const { createFolder, createDoc, updateDoc, enqueueSnackbar } = vi.hoisted(() => ({
  createFolder: vi.fn(),
  createDoc: vi.fn(),
  updateDoc: vi.fn(),
  enqueueSnackbar: vi.fn(),
}));

const tree = [{ _id: "folder-1", type: "folder", title: "Drinks", children: [] }];

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/shared/hooks/useAuthRole", () => ({ useAuthRole: () => ({ isAdmin: true }) }));
vi.mock("@/shared/hooks/useConfirm", () => ({ useConfirm: () => vi.fn() }));
vi.mock("../components/docs/DocsEditor", () => ({ default: () => null }));
vi.mock("../components/docs/DocsViewer", () => ({ default: () => null }));
vi.mock("@/redux/api/endpoints", () => ({
  useGetDocTreeQuery: () => ({ data: tree, isLoading: false }),
  useGetDocByIdQuery: () => ({ isLoading: false, isFetching: false }),
  useCreateFolderMutation: () => [createFolder],
  useCreateDocMutation: () => [createDoc],
  useUpdateDocMutation: () => [updateDoc, { isLoading: false }],
  usePublishDocMutation: () => [vi.fn()],
  useUnpublishDocMutation: () => [vi.fn()],
  useDeleteDocNodeMutation: () => [vi.fn(), { isLoading: false }],
}));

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

beforeEach(() => {
  vi.resetAllMocks();
  render(
    <MemoryRouter initialEntries={["/docs"]}>
      <Path />
      <Routes>
        <Route path="/docs" element={<Docs />} />
        <Route path="/docs/:docId" element={<Docs />} />
      </Routes>
    </MemoryRouter>
  );
});

afterEach(cleanup);

test("a failed create keeps the form open", async () => {
  createFolder.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Title is taken" } }) });
  await click(screen.getByRole("button", { name: "Folder" }));
  await submit("New Folder", "Recipes", "Create Folder");

  expect(createFolder).toHaveBeenCalledExactlyOnceWith({ title: "Recipes", parentId: null });
  expect(within(dialog("New Folder")).getByRole("alert").textContent).toBe("Title is taken");
  expect(within(dialog("New Folder")).getByRole<HTMLInputElement>("textbox").value).toBe("Recipes");
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Title is taken", { variant: "error" });
});

test("creating a document in a folder opens it", async () => {
  createDoc.mockReturnValue({ unwrap: () => Promise.resolve({ data: { _id: "doc-1" } }) });
  await click(screen.getByRole("button", { name: "Drinks" }));
  await click(screen.getByRole("button", { name: "Document" }));
  await submit("New Document", "Matcha latte", "Create Document");

  expect(createDoc).toHaveBeenCalledExactlyOnceWith({ title: "Matcha latte", parentId: "folder-1", content: "" });
  expect(screen.getByRole("status").textContent).toBe("/docs/doc-1");
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("renaming the selected folder updates its title", async () => {
  updateDoc.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  await click(screen.getByRole("button", { name: "Drinks" }));
  // The first button is that of the selected folder, the second is in its row.
  await click(screen.getAllByRole("button", { name: "Rename folder" })[0]);
  await submit("Rename Folder", "Hot drinks", "Save");

  expect(updateDoc).toHaveBeenCalledExactlyOnceWith({ id: "folder-1", data: { title: "Hot drinks" } });
  expect(screen.queryByRole("dialog")).toBeNull();
  await click(screen.getByRole("button", { name: "Folder" }));
  expect(within(dialog("New Folder")).getByText("Hot drinks")).toBeTruthy();
});
