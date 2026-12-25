// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { STORE_ROLE } from "@/constants/roles";
import type { SessionStore } from "@/types/store";
import CampaignManager from "./CampaignManager";
import Categories from "./Categories";
import Docs from "./Docs";
import Members from "./Members";
import { answerRequests, refetchAll, renderPage } from "./renderPage.testUtils";
import type { ApiRequest } from "./renderPage.testUtils";
import RewardPrograms from "./RewardPrograms";
import ShiftTemplates from "./ShiftTemplates";
import SpendingManager from "./SpendingManager";
import Suppliers from "./Suppliers";
import Tickets from "./Tickets";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
vi.mock("../components/docs/DocsEditor", () => ({ default: () => null }));
vi.mock("../components/docs/DocsViewer", () => ({ default: () => null }));

type RecordData = Record<string, unknown> & { _id: string };

const activeStore: SessionStore = {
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

/** The records per address of a list. */
let lists: Record<string, RecordData[]>;
let saved: ApiRequest[];

const setRecord = (url: string, changes: Record<string, unknown>): void => {
  lists[url] = lists[url].map((record) => ({ ...record, ...changes }));
};

beforeEach(() => {
  lists = {};
  saved = [];
  answerRequests((request) => {
    if (request.method !== "get") {
      saved.push(request);
      return {};
    }
    return lists[request.url];
  });
});

afterEach(cleanup);

const click = async (button: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(button);
  });
};

const field = (label: RegExp): HTMLInputElement => within(screen.getByRole("dialog")).getByLabelText(label);
const type = (label: RegExp, value: string): void => {
  fireEvent.change(field(label), { target: { value } });
};
const submit = async (): Promise<void> => {
  await click(within(screen.getByRole("dialog")).getByRole("button", { name: /^(update|save)/i }));
};

/** The buttons next to a text, for buttons without a name. */
const buttonsNear = (text: string, selector: string): HTMLElement[] => {
  const row = screen.getAllByText(text)[0].closest<HTMLElement>(selector);
  if (!row) throw new Error(`No row around ${text}`);
  return within(row).getAllByRole("button");
};
const byTitle = (title: string) => (): HTMLElement => screen.getAllByTitle(title)[0];
const openTab = async (name: string): Promise<void> =>
  click(await waitFor(() => screen.queryByRole("tab", { name }) ?? screen.getByRole("button", { name })));

interface PageCase {
  name: string;
  page: ReactElement;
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

const CASES: PageCase[] = [
  {
    name: "supplier",
    page: <Suppliers />,
    url: "/api/storage/supplier",
    record: { ...contact, _id: "r1" },
    editButton: byTitle("Edit supplier"),
    changed: [/^Supplier Name/, "name", "New farm"],
    typed: [/Phone/, "phone", "0909"],
  },
  {
    name: "ticket",
    page: <Tickets />,
    url: "/api/ticket",
    record: { _id: "r1", title: "Kind", score: 1, note: "", member: { _id: "m1", name: "Minh" } },
    tab: "Tickets",
    editButton: () => buttonsNear("Kind", ".px-4")[0],
    changed: [/^Title/, "title", "Very kind"],
    typed: [/Note/, "note", "Helped a guest"],
  },
  {
    name: "member",
    page: <Members />,
    url: "/api/member/",
    record: { _id: "r1", name: "Minh", phone: "0901234567", role: "User", salary: 1, isActive: true },
    editButton: byTitle("Edit Member"),
    changed: [/^Full Name/, "name", "Minh Anh"],
    sendsOnlyTyped: true,
    typed: [/^Email/, "email", "minh@example.com"],
  },
  {
    name: "shift template",
    page: <ShiftTemplates />,
    url: "/api/shift-template",
    record: { _id: "r1", name: "Morning", shortName: "MOR", startTime: "07:00", endTime: "12:00", color: "#FF6B6B" },
    editButton: byTitle("Edit"),
    changed: [/^Shift Name/, "name", "Early"],
    typed: [/^Description/, "description", "Opens the store"],
  },
  {
    name: "dish category",
    page: <Categories />,
    url: "/api/category",
    record: { _id: "r1", name: "Tea", color: "#b73e3e", isActive: true },
    editButton: byTitle("Edit category"),
    changed: [/^Category Name/, "name", "Matcha"],
    typed: [/^Description/, "description", "Hot and cold"],
  },
  {
    name: "expense",
    page: <SpendingManager />,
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
    page: <SpendingManager />,
    url: "/api/spending/categories",
    record: { _id: "r1", name: "Food", color: "#3B82F6", isActive: true },
    tab: "Categories",
    editButton: () => buttonsNear("Food", ".p-6")[0],
    changed: [/^Category Name/, "name", "Groceries"],
    typed: [/^Description/, "description", "For the kitchen"],
  },
  {
    name: "vendor",
    page: <SpendingManager />,
    url: "/api/spending/vendors",
    record: { ...contact, _id: "r1" },
    tab: "Vendors",
    editButton: () => buttonsNear("Farm", ".p-6")[1],
    changed: [/^Vendor Name/, "name", "New farm"],
    typed: [/Phone/, "phone", "0909"],
  },
  {
    name: "campaign",
    page: <CampaignManager />,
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
    page: <RewardPrograms />,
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

const openForm = async ({ page, url, record, tab, editButton }: PageCase): Promise<void> => {
  lists[url] = [record];
  await renderPage(page, { activeStore });
  if (tab) await openTab(tab);
  await waitFor(editButton);
  await click(editButton());
};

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
    expect(saved).toHaveLength(1);
    expect(saved[0].body).toMatchObject({ [typed[1]]: typed[2] });
    expect((saved[0].body as RecordData)[changed[1]]).toBe(sendsOnlyTyped ? undefined : changed[2]);
  });

  test("stays open with what was typed when its record leaves the list", async () => {
    await openForm(pageCase);
    type(typed[0], typed[2]);

    lists[url] = [];
    await refetchAll();

    expect(field(changed[0]).value).toBe(pageCase.record[changed[1]]);
    expect(field(typed[0]).value).toBe(typed[2]);
    await submit();
    expect(saved[0].url).toContain("/r1");
    expect(saved[0].body).toMatchObject({ [typed[1]]: typed[2] });
  });
});

const open = (name: string): Promise<void> => {
  const pageCase = CASES.find((candidate) => candidate.name === name);
  if (!pageCase) throw new Error(`No case ${name}`);
  return openForm(pageCase);
};

describe("a choice that was emptied stays empty", () => {
  test("stores of a member", async () => {
    const url = "/api/member/";
    const stores = [{ _id: "s1", name: "Hiko", code: "HK1", isActive: true, storeRole: "Staff" }];
    lists["/api/store"] = stores;
    await openForm({ ...CASES[2], record: { ...CASES[2].record, assignedStores: stores }, editButton: byTitle("Manage Store Access") });
    await click(await within(screen.getByRole("dialog")).findByText("Hiko"));
    expect(within(screen.getByRole("dialog")).getByText("0 stores assigned")).toBeTruthy();

    setRecord(url, { name: "Minh Anh", assignedStores: [{ ...stores[0], storeRole: "Manager" }] });
    await refetchAll();
    await screen.findByRole("dialog", { name: /Minh Anh/ });

    expect(within(screen.getByRole("dialog")).getByText("0 stores assigned")).toBeTruthy();
  });

  test("categories of a reward program", async () => {
    const tea = { _id: "c1", name: "Tea", color: "#b73e3e" };
    lists["/api/category"] = [tea];
    const pageCase = CASES[CASES.length - 1];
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
  lists["/api/docs/tree"] = [{ _id: "f0", type: "folder", title: "Menu", children: [folder] }];
  await renderPage(<Docs />, { path: "/docs" });
  await click(await screen.findByRole("button", { name: "Menu" }));
  await click((await screen.findAllByRole("button", { name: "Rename folder" }))[0]);
  expect(field(/^Title/).value).toBe("Menu");

  lists["/api/docs/tree"] = [{ _id: "f0", type: "folder", title: "Food", children: [folder] }];
  await refetchAll();
  await waitFor(() => expect(field(/^Title/).value).toBe("Food"));

  type(/^Title/, "Typed");
  lists["/api/docs/tree"] = [];
  await refetchAll();
  expect(field(/^Title/).value).toBe("Typed");
});

test("a record that is opened again between its save and the refetch gets the saved values", async () => {
  const pageCase = CASES[0];
  await openForm(pageCase);
  let finishRefetch = (): void => undefined;
  answerRequests(async (request) => {
    if (request.method !== "get") {
      saved.push(request);
      return {};
    }
    if (request.url !== pageCase.url) return [];
    await new Promise<void>((resolve) => {
      finishRefetch = resolve;
    });
    return [{ ...pageCase.record, name: "New farm" }];
  });
  type(/^Supplier Name/, "New farm");
  await submit();
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  await click(pageCase.editButton());
  type(/Phone/, "0909");
  await act(async () => finishRefetch());
  await waitFor(() => expect(field(/^Supplier Name/).value).toBe("New farm"));
  await submit();
  expect(saved[1].body).toMatchObject({ name: "New farm", phone: "0909" });
});

describe("the wheel slots of a campaign", () => {
  const url = "/api/campaign";
  const slot = (label: string): Record<string, unknown> => ({
    label,
    rewardType: "no_prize",
    weight: 10,
    color: "#ffffff",
  });
  const labels = (): string[] =>
    within(screen.getByRole("dialog"))
      .getAllByLabelText<HTMLInputElement>(/^Label/)
      .map(({ value }) => value);
  const inForm = (name: string): HTMLElement => within(screen.getByRole("dialog")).getByRole("button", { name });
  const changeOnServer = async (names: string[]): Promise<void> => {
    setRecord(url, { name: "Summer spin", wheelSlots: names.map(slot) });
    await refetchAll();
    // The list behind the form shows that the change has arrived.
    await screen.findByText("Summer spin");
  };

  beforeEach(() => open("campaign"));

  test("follow the server while nobody changed them", async () => {
    await changeOnServer(["A", "New"]);
    await waitFor(() => expect(labels()).toEqual(["A", "New"]));
    await changeOnServer(["A", "New", "C", "D"]);
    await waitFor(() => expect(labels()).toEqual(["A", "New", "C", "D"]));
  });

  test("keep a typed label", async () => {
    fireEvent.change(screen.getAllByLabelText(/^Label/)[1], { target: { value: "Typed" } });
    await changeOnServer(["A", "B", "C"]);
    expect(labels()).toEqual(["A", "Typed", "C"]);
    await changeOnServer(["A"]);
    expect(labels()).toEqual(["A", "Typed", "C"]);
  });

  test("keep an added slot", async () => {
    await click(inForm("Add slot"));
    await changeOnServer(["A", "B", "C"]);
    expect(labels()).toEqual(["A", "B", "C", ""]);
  });

  test("keep a removed slot removed", async () => {
    await click(within(screen.getByRole("dialog")).getAllByRole("button", { name: /remove/i })[0]);
    await changeOnServer(["A", "B", "C"]);
    expect(labels()).toEqual(["B", "C"]);
    await submit();
    expect((saved[0].body as { wheelSlots: unknown[] }).wheelSlots).toHaveLength(2);
  });
});
