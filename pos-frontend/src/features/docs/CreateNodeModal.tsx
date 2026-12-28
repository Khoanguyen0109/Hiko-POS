import type { ReactElement } from "react";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { Button } from "@/shared/ui/Button";
import { FormSheet, TextField, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { DocNode } from "@/types/doc";
import { nodeTitleSchema } from "./nodeTitleSchema";
import type { NodeTitleFormInput, NodeTitleFormValues } from "./nodeTitleSchema";

const FIELD_STYLES: FieldStyles = { look: "inputField" };

interface CreateNodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Creates the folder or document. A rejected promise keeps the form open and shows the error. */
  onSubmit: (title: string) => Promise<void>;
  type: DocNode["type"];
  /** Title of the folder that will contain the new node. */
  parentTitle?: string;
}

const CreateNodeModal = ({ isOpen, onClose, onSubmit, type, parentTitle }: CreateNodeModalProps): ReactElement => {
  const notify = useNotify();
  const form = useZodForm(nodeTitleSchema, { defaultValues: { title: "" } });
  const label = type === "folder" ? "Folder" : "Document";

  const handleSubmit = async ({ title }: NodeTitleFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      await onSubmit(title.trim());
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, "Failed to create");
      sheet.showError(message);
      notify.error(message);
    }
  };

  return (
    <FormSheet
      form={form}
      recordKey={null}
      onSubmit={handleSubmit}
      isOpen={isOpen}
      onClose={onClose}
      title={`New ${label}`}
      size="sm"
      className="space-y-0"
      bodyClassName="p-6"
      fieldStyles={FIELD_STYLES}
      isFooterPinned
      footer={({ submitProps, isBusy }) => (
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button {...submitProps} loading={isBusy} className="flex-1">
            {`Create ${label}`}
          </Button>
        </div>
      )}
    >
      {parentTitle === undefined ? null : (
        <p className="text-sm text-content-muted mb-4">
          Inside: <span className="text-content">{parentTitle}</span>
        </p>
      )}
      <TextField<NodeTitleFormInput>
        name="title"
        label="Title"
        required
        autoFocus
        placeholder={`Enter ${label.toLowerCase()} title`}
      />
    </FormSheet>
  );
};

export default CreateNodeModal;
