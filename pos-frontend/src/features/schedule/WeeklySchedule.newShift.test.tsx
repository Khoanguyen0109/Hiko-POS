// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { BoundFunctions, queries } from "@testing-library/react";
import { enqueueSnackbar } from "notistack";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { activeStore, click, submit } from "@/pages/editedRecord.testUtils";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";
import type { ApiRequest } from "@/pages/renderPage.testUtils";
import WeeklySchedule from "./WeeklySchedule";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

const OTHER_MEMBERS =
  "The shift was saved with different members than you chose. Close it and open it again to check.";
const SUCCESS = "Member assignments updated";
const template = { _id: "t1", name: "Evening", startTime: "17:00", endTime: "22:00", store: "s1", isActive: true };
const people = ["Lan", "Minh", "Vy"].map((name) => ({ _id: name, name, isActive: true, assignedStores: [] }));

/** The members of the stored shift, or null without one. Like the backend, a second creation changes nothing. */
let stored: string[] | null = null;
/** Members that the backend leaves out of a new shift, because they are not active any more. */
let deactivated: string[] = [];
let saved: ApiRequest[] = [];
/** What happens to the answer of the first save, which is applied at once. */
let answerFirst: () => Promise<void>;

const getShift = (): unknown => ({
  _id: "p1",
  store: "s1",
  date: "2026-12-23T17:00:00.000Z",
  year: 2026,
  weekNumber: 52,
  shiftTemplate: template,
  assignedMembers: (stored ?? []).map((_id) => ({ member: { _id, name: _id }, status: "scheduled" })),
});

const dialog = (): BoundFunctions<typeof queries> => within(screen.getByRole("dialog"));
const toggle = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(dialog().getByText(name));
  });
};
/** Opens the evening shift of December 24. */
const openCell = async (): Promise<void> => {
  const cells = await screen.findAllByTitle("Click to assign members");
  await click(cells[1]);
  await dialog().findByText("Lan");
};
const messages = (): unknown[] => vi.mocked(enqueueSnackbar).mock.calls.map(([message]) => message);

beforeEach(async () => {
  vi.mocked(enqueueSnackbar).mockReset();
  vi.useFakeTimers({ now: new Date("2026-12-23T01:00:00.000Z"), toFake: ["Date"] });
  stored = null;
  deactivated = [];
  saved = [];
  answerRequests(async ({ method, url, body, ...request }) => {
    if (url === "/api/schedule" && method === "post") {
      saved.push({ method, url, body, ...request });
      stored ??= (body as { memberIds: string[] }).memberIds.filter((id) => !deactivated.includes(id));
      if (saved.length === 1) await answerFirst();
      return getShift();
    }
    if (url.endsWith("/check-conflicts")) return [];
    if (method !== "get") {
      saved.push({ method, url, body, ...request });
      return [];
    }
    if (url.includes("/api/schedule/")) return stored ? [getShift()] : [];
    if (url.includes("/api/shift-template")) return [template];
    if (url.includes("/api/store")) return [{ ...activeStore, isActive: true }];
    return url.includes("/api/member") ? people : [];
  });
  await renderPage(<WeeklySchedule />, { activeStore });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** The form says that nothing was saved, and the next opening shows and changes the stored shift. */
const expectRefusal = async (): Promise<void> => {
  await waitFor(() => expect(dialog().getByRole("alert").textContent).toBe(OTHER_MEMBERS));
  expect(messages()).toContain(OTHER_MEMBERS);
  expect(stored).toEqual(["Lan"]);
  expect(saved.map(({ method }) => method)).toEqual(["post", "post"]);

  await click(dialog().getByRole("button", { name: "Cancel" }));
  await openCell();
  await dialog().findByText("1 member selected");
  await toggle("Vy");
  await submit();
  expect(saved[2]).toMatchObject({ url: "/api/schedule/p1/batch-assign", body: { memberIds: ["Lan", "Vy"] } });
};

test("a new shift that is opened again during its first save does not lose a change silently", async () => {
  let finishFirst = (): void => undefined;
  answerFirst = () =>
    new Promise((resolve) => {
      finishFirst = resolve;
    });
  await openCell();
  await toggle("Lan");
  await submit();
  await click(dialog().getByRole("button", { name: "Cancel" }));
  await openCell();
  await toggle("Minh");
  await act(async () => finishFirst());
  await waitFor(() => expect(messages()).toEqual([SUCCESS]));

  await submit();
  await expectRefusal();
  expect(messages().filter((message) => message === SUCCESS)).toHaveLength(2);
});

test("a new shift whose first save timed out but was applied does not lose a change silently", async () => {
  answerFirst = () => Promise.reject(new Error("The request timed out"));
  await openCell();
  await toggle("Lan");
  await submit();
  await waitFor(() => expect(messages()).toEqual(["The request timed out"]));

  await toggle("Minh");
  await submit();
  await expectRefusal();
});

test("saving the same members again after a timeout succeeds", async () => {
  answerFirst = () => Promise.reject(new Error("The request timed out"));
  await openCell();
  await toggle("Lan");
  await submit();
  await submit();
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(messages()).toContain(SUCCESS);
});

test("a new shift without a member who was deactivated meanwhile says that the members differ", async () => {
  answerFirst = () => Promise.resolve();
  deactivated = ["Minh"];
  await openCell();
  await toggle("Lan");
  await toggle("Minh");
  await submit();
  await waitFor(() => expect(dialog().getByRole("alert").textContent).toBe(OTHER_MEMBERS));
  expect(stored).toEqual(["Lan"]);
  expect(messages()).not.toContain(SUCCESS);
});
