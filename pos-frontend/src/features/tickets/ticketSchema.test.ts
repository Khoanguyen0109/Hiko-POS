import { expect, test } from "vitest";
import type { Ticket } from "@/types/ticket";
import { ticketSchemas, toFormValues, toPayload } from "./ticketSchema";
import type { TicketFormInput } from "./ticketSchema";

const ticket: Ticket = {
  _id: "ticket-1",
  member: { _id: "m1", name: "Lan" },
  title: "Great service",
  score: 10,
  note: "Busy day",
};

const errors = (changes: Partial<TicketFormInput>, mode: "create" | "edit" = "create"): unknown[] =>
  ticketSchemas[mode]
    .safeParse({ ...toFormValues(ticket), ...changes })
    .error?.issues.map(({ path, message }) => [path[0], message]) ?? [];

test("a ticket goes through the form unchanged, without its member", () => {
  expect(toPayload(ticketSchemas.edit.parse(toFormValues(ticket)), "edit")).toEqual({
    title: "Great service",
    score: 10,
    note: "Busy day",
  });
});

test("a new ticket needs a member, title and score", () => {
  expect(errors(toFormValues(null))).toEqual([
    ["title", "Title is required"],
    ["score", "Score must be a whole number ≥ 1"],
    ["memberId", "Please select a member"],
  ]);
  expect(errors(toFormValues({ ...ticket, member: null }), "edit")).toEqual([]);
});

test("applies the limits of the title and the score", () => {
  expect(errors({ title: ` ${"a".repeat(200)} ` })).toEqual([]);
  expect(errors({ title: "a".repeat(201) })).toEqual([["title", "Title must be 200 characters or fewer"]]);
  expect(errors({ score: "1" })).toEqual([]);
  for (const score of ["0", "-1", "1.5"]) {
    expect(errors({ score })).toEqual([["score", "Score must be a whole number ≥ 1"]]);
  }
});

test("a blank note is left out of a create, and cleared by an update", () => {
  const values = ticketSchemas.create.parse({ ...toFormValues(ticket), title: " Great service ", note: " " });
  expect(toPayload(values, "create")).toEqual({ memberId: "m1", title: "Great service", score: 10 });
  expect(toPayload(values, "edit")).toEqual({ title: "Great service", score: 10, note: "" });
});
