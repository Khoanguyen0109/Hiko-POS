// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { getCase } from "./editedRecord.cases";
import { backend, click, field, openForm, setRecord, startBackend, submit, type } from "./editedRecord.testUtils";
import { refetchAll } from "./renderPage.testUtils";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

beforeEach(startBackend);
afterEach(cleanup);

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

  beforeEach(() => openForm(getCase("campaign")));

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
    expect((backend.saved[0].body as { wheelSlots: unknown[] }).wheelSlots).toHaveLength(2);
  });

  test("do not keep the other fields from the server out when they are changed", async () => {
    await click(within(screen.getByRole("dialog")).getAllByRole("button", { name: /remove/i })[0]);
    type(/^Description/, "Typed");
    setRecord(url, { description: "From the server" });
    await changeOnServer(["A", "B", "C"]);
    await waitFor(() => expect(field(/^Name/).value).toBe("Summer spin"));
    expect(field(/^Description/).value).toBe("Typed");
    expect(labels()).toEqual(["B", "C"]);
    await submit();
    expect(backend.saved[0].body).toMatchObject({
      name: "Summer spin",
      description: "Typed",
      wheelSlots: [{ label: "B" }, { label: "C" }],
    });
  });
});
