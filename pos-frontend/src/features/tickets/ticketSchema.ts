import { z } from "zod";
import { omitEmpty, requiredNumber, requiredText } from "@/shared/ui/form";
import type { Ticket } from "@/types/ticket";

const SCORE_ERROR = "Score must be a whole number ≥ 1";

const ticketFields = {
  title: requiredText("Title is required").refine(
    (value) => value.trim().length <= 200,
    "Title must be 200 characters or fewer"
  ),
  score: requiredNumber(SCORE_ERROR).pipe(z.number().refine((value) => Number.isInteger(value) && value >= 1, SCORE_ERROR)),
  note: z.string(),
};

/** The member is only chosen when creating; the edit form has no field for it. */
export const ticketSchemas = {
  create: z.object({ ...ticketFields, memberId: z.string().min(1, "Please select a member") }),
  edit: z.object({ ...ticketFields, memberId: z.string() }),
};

export type TicketFormInput = z.input<typeof ticketSchemas.create>;
export type TicketFormValues = z.output<typeof ticketSchemas.create>;

export const toFormValues = (ticket: Ticket | null): TicketFormInput => ({
  memberId: ticket?.member?._id ?? "",
  title: ticket?.title ?? "",
  score: ticket ? String(ticket.score) : "",
  note: ticket?.note ?? "",
});

/** The endpoint cannot change the member. An update sends an empty note as "", which clears it. */
export const toPayload = (
  { memberId, ...values }: TicketFormValues,
  mode: "create" | "edit"
): Partial<TicketFormValues> => {
  const payload = { ...values, title: values.title.trim(), note: values.note.trim() };
  return mode === "create" ? omitEmpty({ memberId, ...payload }) : payload;
};
