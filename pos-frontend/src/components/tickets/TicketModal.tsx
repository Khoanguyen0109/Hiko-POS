import type { ReactElement } from "react";
import { MdPerson, MdStar } from "react-icons/md";
import { useCreateTicketMutation, useUpdateTicketMutation } from "@/redux/api/endpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { FormSheet, NumberField, SelectField, TextareaField, TextField, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { Ticket } from "@/types/ticket";
import { ticketSchemas, toFormValues, toPayload } from "./ticketSchema";
import type { TicketFormInput, TicketFormValues } from "./ticketSchema";

// The old form did not mark its required fields, so the star stays hidden.
const FIELD_STYLES: FieldStyles = {
  label: "mb-1.5 font-medium",
  requiredMark: "hidden",
  control: "bg-surface-input px-3 py-2.5 text-sm",
  error: "text-xs",
};

interface TicketMember {
  _id: string;
  name: string;
  /** Role in the store. */
  role: string;
  isActive?: boolean;
}

interface TicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** The ticket to edit; without one, the form creates a ticket. */
  ticket: Ticket | null;
  members: TicketMember[];
}

const TicketModal = ({ isOpen, onClose, ticket, members }: TicketModalProps): ReactElement => {
  const notify = useNotify();
  const [createTicket] = useCreateTicketMutation();
  const [updateTicket] = useUpdateTicketMutation();
  const form = useZodForm(ticketSchemas[ticket ? "edit" : "create"], {
    values: toFormValues(ticket),
    resetOptions: { keepDirtyValues: true },
  });

  const handleSubmit = async (values: TicketFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      if (ticket) {
        await updateTicket({ ticketId: ticket._id, ...toPayload(values, "edit") }).unwrap();
        notify.success("Ticket updated!");
      } else {
        await createTicket(toPayload(values, "create")).unwrap();
        notify.success("Ticket created!");
      }
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, "Failed to save ticket");
      sheet.showError(message);
      notify.error(message);
    }
  };

  const submitText = ticket ? "Update" : "Create";
  const title = (
    <h2 className="flex items-center gap-2 text-lg font-semibold text-content">
      <MdStar className="text-brand" />
      {ticket ? "Edit Ticket" : "New Ticket"}
    </h2>
  );

  return (
    <FormSheet
      form={form}
      recordKey={ticket?._id ?? null}
      onSubmit={handleSubmit}
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="md"
      className="space-y-4"
      fieldStyles={FIELD_STYLES}
      footer={({ submitProps, isBusy }) => (
        <div className="flex gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="flex-1 py-2.5 rounded-lg border border-line text-content-muted text-sm font-medium hover:bg-surface-input transition-colors"
          >
            Cancel
          </button>
          <button
            {...submitProps}
            className="flex-1 py-2.5 rounded-lg bg-brand text-content text-sm font-semibold hover:bg-brand-hover transition-colors disabled:opacity-50"
          >
            {isBusy ? "Saving…" : submitText}
          </button>
        </div>
      )}
    >
      {ticket ? null : (
        <SelectField<TicketFormInput>
          name="memberId"
          label={
            <>
              <MdPerson className="inline mr-1.5" />
              Member
            </>
          }
          required
          placeholder="Select a member…"
          options={members
            .filter((member) => member.isActive !== false)
            .map(({ _id, name, role }) => ({ value: _id, label: `${name} (${role})` }))}
        />
      )}
      <TextField<TicketFormInput>
        name="title"
        label="Title"
        required
        maxLength={200}
        placeholder="e.g. Excellent customer service"
      />
      <NumberField<TicketFormInput>
        name="score"
        label={
          <>
            Score <span className="text-content-subtle text-xs">(whole number ≥ 1)</span>
          </>
        }
        required
        inputMode="numeric"
        min={1}
        step={1}
        placeholder="10"
      />
      <TextareaField<TicketFormInput>
        name="note"
        label={
          <>
            Note <span className="text-content-subtle text-xs">(optional)</span>
          </>
        }
        placeholder="Additional details…"
      />
    </FormSheet>
  );
};

export default TicketModal;
