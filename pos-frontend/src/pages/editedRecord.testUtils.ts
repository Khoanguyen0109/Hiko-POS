import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { createElement } from "react";
import type { ComponentType } from "react";
import { STORE_ROLE } from "@/constants/roles";
import type { SessionStore } from "@/types/store";
import CampaignManager from "./CampaignManager";
import Categories from "./Categories";
import Members from "./Members";
import { answerRequests, renderPage } from "./renderPage.testUtils";
import type { ApiRequest } from "./renderPage.testUtils";
import RewardPrograms from "./RewardPrograms";
import ShiftTemplates from "./ShiftTemplates";
import SpendingManager from "./SpendingManager";
import Suppliers from "./Suppliers";
import Tickets from "./Tickets";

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
  await click(within(screen.getByRole("dialog")).getByRole("button", { name: /^(update|save)/i }));
};

/** The buttons next to a text, for buttons without a name. */
const buttonsNear = (text: string, selector: string): HTMLElement[] => {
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

const contact = { name: "Farm", phone: "0901", isActive: true };

export const CASES: PageCase[] = [
  {
    name: "supplier",
    Page: Suppliers,
    url: "/api/storage/supplier",
    record: { ...contact, _id: "r1" },
    editButton: byTitle("Edit supplier"),
    changed: [/^Supplier Name/, "name", "New farm"],
    typed: [/Phone/, "phone", "0909"],
  },
  {
    name: "ticket",
    Page: Tickets,
    url: "/api/ticket",
    record: { _id: "r1", title: "Kind", score: 1, note: "", member: { _id: "m1", name: "Minh" } },
    tab: "Tickets",
    editButton: () => buttonsNear("Kind", ".px-4")[0],
    changed: [/^Title/, "title", "Very kind"],
    typed: [/Note/, "note", "Helped a guest"],
  },
  {
    name: "member",
    Page: Members,
    url: "/api/member/",
    record: { _id: "r1", name: "Minh", phone: "0901234567", role: "User", salary: 1, isActive: true },
    editButton: byTitle("Edit Member"),
    changed: [/^Full Name/, "name", "Minh Anh"],
    sendsOnlyTyped: true,
    typed: [/^Email/, "email", "minh@example.com"],
  },
  {
    name: "shift template",
    Page: ShiftTemplates,
    url: "/api/shift-template",
    record: { _id: "r1", name: "Morning", shortName: "MOR", startTime: "07:00", endTime: "12:00", color: "#FF6B6B" },
    editButton: byTitle("Edit"),
    changed: [/^Shift Name/, "name", "Early"],
    typed: [/^Description/, "description", "Opens the store"],
  },
  {
    name: "dish category",
    Page: Categories,
    url: "/api/category",
    record: { _id: "r1", name: "Tea", color: "#b73e3e", isActive: true },
    editButton: byTitle("Edit category"),
    changed: [/^Category Name/, "name", "Matcha"],
    typed: [/^Description/, "description", "Hot and cold"],
  },
  {
    name: "expense",
    Page: SpendingManager,
    url: "/api/spending",
    record: {
      _id: "r1",
      title: "Milk",
      amount: 1000,
      category: { _id: "c1", name: "Food" },
      paymentStatus: "pending",
      paymentMethod: "cash",
    },
    editButton: byTitle("Edit"),
    changed: [/^Title/, "title", "Oat milk"],
    typed: [/^Payment Reference/, "paymentReference", "REF1"],
  },
  {
    name: "spending category",
    Page: SpendingManager,
    url: "/api/spending/categories",
    record: { _id: "r1", name: "Food", color: "#3B82F6", isActive: true },
    tab: "Categories",
    editButton: () => buttonsNear("Food", ".p-6")[0],
    changed: [/^Category Name/, "name", "Groceries"],
    typed: [/^Description/, "description", "For the kitchen"],
  },
  {
    name: "vendor",
    Page: SpendingManager,
    url: "/api/spending/vendors",
    record: { ...contact, _id: "r1" },
    tab: "Vendors",
    editButton: () => buttonsNear("Farm", ".p-6")[1],
    changed: [/^Vendor Name/, "name", "New farm"],
    typed: [/Phone/, "phone", "0909"],
  },
  {
    name: "campaign",
    Page: CampaignManager,
    url: "/api/campaign",
    record: {
      _id: "r1",
      name: "Spin",
      slug: "spin",
      isActive: true,
      maxPlaysPerPhone: 1,
      wheelSlots: ["A", "B", "C"].map((label) => ({ label, rewardType: "no_prize", weight: 10, color: "#ffffff" })),
    },
    editButton: byTitle("Edit"),
    changed: [/^Name/, "name", "Summer spin"],
    typed: [/^Description/, "description", "For June"],
  },
  {
    name: "reward program",
    Page: RewardPrograms,
    url: "/api/reward-program",
    record: {
      _id: "r1",
      name: "Loyal",
      type: "percentage_discount",
      dishThreshold: 5,
      discountPercent: 10,
      priority: 0,
      isActive: true,
      eligibleCategories: [],
    },
    editButton: () => screen.getByRole("button", { name: "Edit" }),
    changed: [/^Name/, "name", "Very loyal"],
    typed: [/^Description/, "description", "Every fifth"],
  },
];

export const openForm = async ({ Page, url, record, tab, editButton }: PageCase): Promise<void> => {
  backend.lists[url] = [record];
  await renderPage(createElement(Page), { activeStore });
  if (tab) await openTab(tab);
  await waitFor(editButton);
  await click(editButton());
};

/** The case with a name. */
export const getCase = (name: string): PageCase => {
  const pageCase = CASES.find((candidate) => candidate.name === name);
  if (!pageCase) throw new Error(`No case ${name}`);
  return pageCase;
};
