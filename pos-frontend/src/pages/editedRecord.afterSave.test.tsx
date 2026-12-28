// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { OUTDATED_MESSAGE } from "@/shared/ui/form/openSheets";
import { CASES, getCase } from "./editedRecord.cases";
import { backend, click, field, openForm, setRecord, startBackend, submit, type } from "./editedRecord.testUtils";
import type { PageCase, RecordData } from "./editedRecord.testUtils";
import { answerRequests, refetchAll } from "./renderPage.testUtils";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

/** Answers the lists that are asked for after the save; before that, they wait. */
let answerLists: (isBroken?: boolean) => Promise<void>;

beforeEach(startBackend);
afterEach(async () => {
  vi.useRealTimers();
  // The cases share an id, so nothing may still wait for the last save.
  await answerLists();
  cleanup();
});

const submitButton = (): HTMLButtonElement =>
  within(screen.getByRole("dialog")).getByRole("button", { name: /^(updat|sav)/i });
const warning = (): string | null | undefined =>
  within(screen.getByRole("dialog")).queryByRole("alert")?.textContent;
const isLocked = (label: RegExp): boolean => field(label).matches(":disabled") && submitButton().disabled;

/** Saves a changed field, and opens the record again before the list has the new value. */
const saveAndReopen = async (pageCase: PageCase): Promise<void> => {
  const { url, changed, editButton } = pageCase;
  await openForm(pageCase);

  let waiting: (() => void)[] = [];
  let isBroken = false;
  let isHeld = false;
  answerRequests(async (request) => {
    if (request.method !== "get") {
      backend.saved.push(request);
      setRecord(url, { [changed[1]]: changed[2] });
      isHeld = true;
      return {};
    }
    if (isHeld) await new Promise<void>((resolve) => waiting.push(resolve));
    if (isBroken) throw new Error("The server is away");
    return backend.lists[request.url];
  });
  answerLists = async (broken = false) => {
    isBroken = broken;
    isHeld = false;
    await act(async () => {
      waiting.forEach((resolve) => resolve());
      waiting = [];
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  };

  type(changed[0], changed[2]);
  await submit();
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await click(editButton());
  expect(field(changed[0]).value).toBe(pageCase.record[changed[1]]);
};

describe.each(CASES)("a $name that is opened again before the list has its saved values", (pageCase) => {
  const { changed, typed, sendsOnlyTyped } = pageCase;

  test("can be changed once they are there, and keeps them", async () => {
    await saveAndReopen(pageCase);
    expect(isLocked(typed[0])).toBe(true);
    await act(async () => submitButton().click());
    expect(backend.saved).toHaveLength(1);

    await answerLists();
    await waitFor(() => expect(isLocked(typed[0])).toBe(false));
    expect(field(changed[0]).value).toBe(changed[2]);
    type(typed[0], typed[2]);
    await submit();
    const body = backend.saved[1].body as RecordData;
    expect(body).toMatchObject({ [typed[1]]: typed[2] });
    expect(body[changed[1]]).toBe(sendsOnlyTyped ? undefined : changed[2]);
  });
});

describe("when the saved values do not come", () => {
  const supplier = getCase("supplier");
  const [name, phone] = [supplier.changed[0], supplier.typed[0]];

  test("a failure unlocks the form with a warning, and opening it again tries once more", async () => {
    await saveAndReopen(supplier);
    await answerLists(true);
    await waitFor(() => expect(isLocked(phone)).toBe(false));
    expect(warning()).toBe(OUTDATED_MESSAGE);
    type(phone, "0909");
    expect(field(phone).value).toBe("0909");

    await click(screen.getAllByRole("button", { name: "Close" })[0]);
    await answerLists();
    await click(supplier.editButton());
    await waitFor(() => expect(field(name).value).toBe("New farm"));
    await waitFor(() => expect(isLocked(phone)).toBe(false));
    expect(warning()).toBeUndefined();
  });

  test("a slow answer unlocks the form after 10 seconds, and does not replace what was typed since", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    await saveAndReopen(supplier);
    await act(() => vi.advanceTimersByTimeAsync(9_000));
    expect(isLocked(phone)).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(1_100));
    expect(isLocked(phone)).toBe(false);
    expect(warning()).toBe(OUTDATED_MESSAGE);

    type(phone, "0909");
    await answerLists();
    await waitFor(() => expect(field(name).value).toBe("New farm"));
    expect(field(phone).value).toBe("0909");
  });

  test("a later refetch does not lock an open form", async () => {
    await saveAndReopen(supplier);
    await answerLists();
    await waitFor(() => expect(isLocked(phone)).toBe(false));
    type(phone, "0909");
    await refetchAll();
    expect(isLocked(phone)).toBe(false);
    expect(field(phone).value).toBe("0909");
  });
});
