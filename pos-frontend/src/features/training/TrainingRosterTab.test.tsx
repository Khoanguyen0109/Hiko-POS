// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { answerRequests, refetchAll, renderPage } from "@/pages/renderPage.testUtils";
import TrainingRosterTab from "./TrainingRosterTab";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

const LAN = { _id: "u1", name: "Lan" };
const HOA = { _id: "u3", name: "Hoa" };

let isTeamBroken: boolean;
let teamFailures: number;

beforeEach(() => {
  isTeamBroken = false;
  teamFailures = 0;
  answerRequests(({ url }) => {
    if (url !== "/api/training/team") {
      return { user: LAN, startDate: "2026-12-01", buddies: [], permissions: { canEditAssignment: true } };
    }
    if (isTeamBroken) {
      teamFailures += 1;
      throw new Error("The server is away");
    }
    return [LAN, HOA].map((user) => ({ user, storeRole: "Staff" }));
  });
});

afterEach(cleanup);

test("a team that cannot be fetched again keeps the open sheet and what was typed", async () => {
  await renderPage(<TrainingRosterTab scope="team" />);
  const card = await screen.findByRole("button", { name: /Lan/ });
  await act(async () => {
    fireEvent.click(card);
  });
  const date = await screen.findByLabelText<HTMLInputElement>("Start date");
  fireEvent.change(date, { target: { value: "2026-12-05" } });

  isTeamBroken = true;
  await refetchAll();
  await waitFor(() => expect(teamFailures).toBe(1));
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

  expect(screen.getByLabelText<HTMLInputElement>("Start date").value).toBe("2026-12-05");
  expect(screen.getByRole("button", { name: /Hoa/ })).toBeTruthy();
});

test("shows the error when the team never loaded", async () => {
  isTeamBroken = true;
  await renderPage(<TrainingRosterTab scope="team" />);
  expect(await screen.findByText("The server is away")).toBeTruthy();
});
