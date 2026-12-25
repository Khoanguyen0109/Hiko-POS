import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { createElement } from "react";
import type { ComponentType } from "react";
import { expect } from "vitest";
import { STORE_ROLE } from "@/constants/roles";
import type { SessionStore } from "@/types/store";
import { answerRequests, renderPage } from "./renderPage.testUtils";
import type { ApiRequest } from "./renderPage.testUtils";

export type RecordData = Record<string, unknown> & { _id: string };

export const activeStore: SessionStore = {
  _id: "s1",
  name: "Hiko",
  code: "HK1",
  phone: "",
  bankName: "",
  bankAccountNumber: "",
  bankAccountName: "",
  bankQrImage: "",
  role: STORE_ROLE.OWNER,
};

/** The records per address of a list, and the saves. */
export const backend: { lists: Record<string, RecordData[]>; saved: ApiRequest[] } = { lists: {}, saved: [] };

export const setRecord = (url: string, changes: Record<string, unknown>): void => {
  backend.lists[url] = backend.lists[url].map((record) => ({ ...record, ...changes }));
};

/** Empties the fake backend. Call it before each test. */
export const startBackend = (): void => {
  backend.lists = {};
  backend.saved = [];
  answerRequests((request) => {
    if (request.method !== "get") {
      backend.saved.push(request);
      return {};
    }
    return backend.lists[request.url];
  });
};

export const click = async (button: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(button);
  });
};

export const field = (label: RegExp): HTMLInputElement => within(screen.getByRole("dialog")).getByLabelText(label);
export const type = (label: RegExp, value: string): void => {
  fireEvent.change(field(label), { target: { value } });
};
export const submit = async (): Promise<void> => {
  const button = within(screen.getByRole("dialog")).getByRole<HTMLButtonElement>("button", { name: /^(update|save)/i });
  // Some forms load their stores first.
  await waitFor(() => expect(button.disabled).toBe(false));
  await click(button);
};

/** The buttons next to a text, for buttons without a name. */
export const buttonsNear = (text: string, selector: string): HTMLElement[] => {
  const row = screen.getAllByText(text)[0].closest<HTMLElement>(selector);
  if (!row) throw new Error(`No row around ${text}`);
  return within(row).getAllByRole("button");
};
export const byTitle = (title: string) => (): HTMLElement => screen.getAllByTitle(title)[0];
const openTab = async (name: string): Promise<void> =>
  click(await waitFor(() => screen.queryByRole("tab", { name }) ?? screen.getByRole("button", { name })));

export interface PageCase {
  name: string;
  Page: ComponentType;
  url: string;
  record: RecordData;
  tab?: string;
  editButton: () => HTMLElement;
  /** Changed on the server: label, key and new value. */
  changed: [label: RegExp, key: string, value: string];
  /** Only the fields that the user changed are sent. */
  sendsOnlyTyped?: boolean;
  /** Typed by the user. */
  typed: [label: RegExp, key: string, value: string];
}

export const openForm = async ({ Page, url, record, tab, editButton }: PageCase): Promise<void> => {
  backend.lists[url] = [record];
  await renderPage(createElement(Page), { activeStore });
  if (tab) await openTab(tab);
  await waitFor(editButton);
  await click(editButton());
};
