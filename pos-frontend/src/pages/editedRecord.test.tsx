// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CASES, getCase } from "./editedRecord.cases";
import { backend, byTitle, click, field, openForm, setRecord, startBackend, submit, type } from "./editedRecord.testUtils";
import type { RecordData } from "./editedRecord.testUtils";
import Docs from "@/features/docs/Docs";
import { refetchAll, renderPage } from "./renderPage.testUtils";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
vi.mock("@/features/docs/DocsEditor", () => ({ default: () => null }));
vi.mock("@/features/docs/DocsViewer", () => ({ default: () => null }));

beforeEach(startBackend);
afterEach(cleanup);

describe.each(CASES)("the open form of a $name", (pageCase) => {
  const { url, changed, typed, sendsOnlyTyped } = pageCase;

  test("takes over what changed on the server and keeps what was typed", async () => {
    await openForm(pageCase);
    type(typed[0], typed[2]);

    setRecord(url, { [changed[1]]: changed[2] });
    await refetchAll();

    await waitFor(() => expect(field(changed[0]).value).toBe(changed[2]));
    expect(field(typed[0]).value).toBe(typed[2]);
    await submit();
    expect(backend.saved).toHaveLength(1);
    expect(backend.saved[0].body).toMatchObject({ [typed[1]]: typed[2] });
    expect((backend.saved[0].body as RecordData)[changed[1]]).toBe(sendsOnlyTyped ? undefined : changed[2]);
  });

  test("stays open with what was typed when its record leaves the list", async () => {
    await openForm(pageCase);
    type(typed[0], typed[2]);

    backend.lists[url] = [];
    await refetchAll();
    // The list behind the form shows that the empty answer has arrived.
    await waitFor(() => expect(pageCase.editButton).toThrow());

    expect(field(changed[0]).value).toBe(pageCase.record[changed[1]]);
    expect(field(typed[0]).value).toBe(typed[2]);
    await submit();
    expect(backend.saved[0].url).toContain("/r1");
    expect(backend.saved[0].body).toMatchObject({ [typed[1]]: typed[2] });
  });
});

describe("a choice that was emptied stays empty", () => {
  test("stores of a member", async () => {
    const url = "/api/member/";
    const stores = [{ _id: "s1", name: "Hiko", code: "HK1", isActive: true, storeRole: "Staff" }];
    backend.lists["/api/store"] = stores;
    await openForm({ ...getCase("member"), record: { ...getCase("member").record, assignedStores: stores }, editButton: byTitle("Manage Store Access") });
    await click(await within(screen.getByRole("dialog")).findByText("Hiko"));
    expect(within(screen.getByRole("dialog")).getByText("0 stores assigned")).toBeTruthy();

    setRecord(url, { name: "Minh Anh", assignedStores: [{ ...stores[0], storeRole: "Manager" }] });
    await refetchAll();
    await screen.findByRole("dialog", { name: /Minh Anh/ });

    expect(within(screen.getByRole("dialog")).getByText("0 stores assigned")).toBeTruthy();
  });

  test("categories of a reward program", async () => {
    const tea = { _id: "c1", name: "Tea", color: "#b73e3e" };
    backend.lists["/api/category"] = [tea];
    const pageCase = getCase("reward program");
    await openForm({ ...pageCase, record: { ...pageCase.record, eligibleCategories: [tea] } });
    const button = (): HTMLElement => within(screen.getByRole("dialog")).getByRole("button", { name: "Tea" });
    await click(button());

    setRecord(pageCase.url, { name: "Very loyal", eligibleCategories: [{ ...tea }] });
    await refetchAll();
    await waitFor(() => expect(field(/^Name/).value).toBe("Very loyal"));

    expect(button().getAttribute("aria-pressed")).toBe("false");
  });
});

test("the form for renaming a folder", async () => {
  const folder = { _id: "f1", type: "folder", title: "Drinks", children: [] };
  backend.lists["/api/docs/tree"] = [{ _id: "f0", type: "folder", title: "Menu", children: [folder] }];
  await renderPage(<Docs />, { path: "/docs" });
  await click(await screen.findByRole("button", { name: "Menu" }));
  await click((await screen.findAllByRole("button", { name: "Rename folder" }))[0]);
  expect(field(/^Title/).value).toBe("Menu");

  backend.lists["/api/docs/tree"] = [{ _id: "f0", type: "folder", title: "Food", children: [folder] }];
  await refetchAll();
  await waitFor(() => expect(field(/^Title/).value).toBe("Food"));

  type(/^Title/, "Typed");
  backend.lists["/api/docs/tree"] = [];
  await refetchAll();
  await waitFor(() => expect(screen.queryByRole("button", { name: "Food" })).toBeNull());
  expect(field(/^Title/).value).toBe("Typed");
});
