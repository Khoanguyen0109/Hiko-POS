// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { answerRequests, refetchAll, renderPage } from "@/pages/renderPage.testUtils";
import type { ApiRequest } from "@/pages/renderPage.testUtils";
import type { TrainingPerson } from "@/types/training";
import MemberTrainingSheet from "./MemberTrainingSheet";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

const LAN = { _id: "u1", name: "Lan" };
const MINH = { _id: "u2", name: "Minh" };
const HOA = { _id: "u3", name: "Hoa" };
const NAM = { _id: "u4", name: "Nam" };

interface Detail {
  startDate: string | null;
  buddies: TrainingPerson[];
}

let detail: Detail;
let isBroken: boolean;
let failures: number;
let saved: ApiRequest[];

const memberDetail = (): object => ({ ...detail, user: LAN, permissions: { canEditAssignment: true } });

beforeEach(() => {
  detail = { startDate: "2026-12-01", buddies: [MINH] };
  isBroken = false;
  failures = 0;
  saved = [];
  answerRequests((request) => {
    if (request.url === "/api/training/team") {
      return [LAN, MINH, HOA, NAM].map((user) => ({ user, storeRole: "Staff" }));
    }
    if (isBroken) {
      failures += 1;
      throw new Error("The server is away");
    }
    if (request.method === "patch") {
      saved.push(request);
      const { startDate, buddyIds } = request.body as { startDate: string | null; buddyIds: string[] };
      detail = { startDate, buddies: [MINH, HOA, NAM].filter(({ _id }) => buddyIds.includes(_id)) };
    }
    return memberDetail();
  });
});

afterEach(cleanup);

const render = async (): Promise<void> => {
  await renderPage(<MemberTrainingSheet member={{ user: LAN }} onClose={vi.fn()} />);
};
const open = async (): Promise<void> => {
  await render();
  // Shown once both the training and the team have loaded.
  await screen.findByPlaceholderText("Add a buddy...");
};
const date = (): HTMLInputElement => screen.getByLabelText("Start date");
const setDate = (value: string): void => {
  fireEvent.change(date(), { target: { value } });
};
const saveButton = (): HTMLButtonElement => screen.getByRole("button", { name: "Save" });
const click = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};
const addBuddy = (name: string): void => {
  fireEvent.focus(screen.getByPlaceholderText("Add a buddy..."));
  fireEvent.mouseDown(screen.getByText(name));
};
const buddies = (): (string | null)[] =>
  screen.queryAllByRole("button", { name: /^Remove / }).map((button) => button.getAttribute("aria-label"));

/** Another manager changes the assignment, and the sheet fetches it again. */
const changeOnServer = async (changes: Partial<Detail>): Promise<void> => {
  detail = { ...detail, ...changes };
  await refetchAll();
};

describe("when the data is fetched again", () => {
  test("a typed date stays, and the buddies are the new ones", async () => {
    await open();
    setDate("2026-12-05");
    await changeOnServer({ startDate: "2026-12-02", buddies: [HOA] });
    await waitFor(() => expect(buddies()).toEqual(["Remove Hoa"]));
    expect(date().value).toBe("2026-12-05");

    await click("Save");
    expect(saved[0].body).toEqual({ startDate: "2026-12-05", buddyIds: ["u3"] });
  });

  test("a cleared date stays empty", async () => {
    await open();
    await click("Clear");
    await changeOnServer({ startDate: "2026-12-02", buddies: [HOA] });
    await waitFor(() => expect(buddies()).toEqual(["Remove Hoa"]));
    expect(date().value).toBe("");
  });

  test("an added buddy stays, and the date is the new one", async () => {
    await open();
    addBuddy("Hoa");
    await changeOnServer({ startDate: "2026-12-02", buddies: [MINH, NAM] });
    await waitFor(() => expect(date().value).toBe("2026-12-02"));
    expect(buddies()).toEqual(["Remove Minh", "Remove Hoa"]);
  });

  test("a removed buddy stays removed", async () => {
    await open();
    await click("Remove Minh");
    await changeOnServer({ startDate: "2026-12-02" });
    await waitFor(() => expect(date().value).toBe("2026-12-02"));
    expect(buddies()).toEqual([]);
    expect(saveButton().disabled).toBe(false);
  });

  test("one of several removed buddies stays removed", async () => {
    detail.buddies = [MINH, HOA, NAM];
    await open();
    await click("Remove Hoa");
    await changeOnServer({ startDate: "2026-12-02" });
    await waitFor(() => expect(date().value).toBe("2026-12-02"));
    expect(buddies()).toEqual(["Remove Minh", "Remove Nam"]);
  });

  test("without a change here, everything is new and nothing is to be saved", async () => {
    await open();
    await changeOnServer({ startDate: "2026-12-02", buddies: [HOA] });
    await waitFor(() => expect(date().value).toBe("2026-12-02"));
    expect(buddies()).toEqual(["Remove Hoa"]);
    expect(saveButton().disabled).toBe(true);
  });

  test("a change that was undone does not stay", async () => {
    await open();
    await click("Remove Minh");
    addBuddy("Minh");
    await changeOnServer({ buddies: [HOA] });
    await waitFor(() => expect(buddies()).toEqual(["Remove Hoa"]));
  });

  test("the same buddies in another order are no change", async () => {
    detail.buddies = [MINH, HOA];
    await open();
    await click("Remove Minh");
    addBuddy("Minh");
    expect(saveButton().disabled).toBe(true);
    await changeOnServer({ buddies: [NAM] });
    await waitFor(() => expect(buddies()).toEqual(["Remove Nam"]));
  });

  test("a failure keeps the form and what was typed", async () => {
    await open();
    setDate("2026-12-05");
    isBroken = true;
    await refetchAll();
    await waitFor(() => expect(failures).toBe(1));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(date().value).toBe("2026-12-05");
    expect(screen.queryByText("The server is away")).toBeNull();
  });
});

test("after a save, later changes of others show up again", async () => {
  await open();
  setDate("2026-12-05");
  await click("Remove Minh");
  await click("Save");
  await waitFor(() => expect(saveButton().disabled).toBe(true));
  expect(date().value).toBe("2026-12-05");

  await changeOnServer({ startDate: "2026-12-09", buddies: [NAM] });
  await waitFor(() => expect(date().value).toBe("2026-12-09"));
  expect(buddies()).toEqual(["Remove Nam"]);
});

test("another member never shows the data of the last one", async () => {
  const view = await renderPage(<MemberTrainingSheet member={{ user: LAN }} onClose={vi.fn()} />);
  await screen.findByLabelText("Start date");
  view.unmount();
  answerRequests(({ url }) => (url.endsWith(HOA._id) ? new Promise(() => undefined) : memberDetail()));

  const Switcher = (): ReactElement => {
    const [user, setUser] = useState(LAN);
    return (
      <>
        <button onClick={() => setUser(HOA)}>Next member</button>
        <MemberTrainingSheet member={{ user }} onClose={vi.fn()} />
      </>
    );
  };
  await renderPage(<Switcher />);
  await screen.findByLabelText("Start date");
  await act(async () => {
    fireEvent.click(screen.getByText("Next member"));
  });
  expect(screen.getByRole("dialog", { name: "Hoa" })).toBeTruthy();
  expect(screen.queryByLabelText("Start date")).toBeNull();
  expect(screen.getByText("Loading training...")).toBeTruthy();
});

test("shows the error when there is nothing to show", async () => {
  isBroken = true;
  await render();
  expect(await screen.findByText("The server is away")).toBeTruthy();
  expect(screen.queryByLabelText("Start date")).toBeNull();
});
