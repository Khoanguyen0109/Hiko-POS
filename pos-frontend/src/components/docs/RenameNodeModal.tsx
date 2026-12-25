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

interface RenameNodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Saves the new title. A rejected promise keeps the form open and shows the error. */
  onSubmit: (title: string) => Promise<void>;
  /** The folder or document to rename; without one, nothing is shown. */
  node: DocNode | null;
}

const RenameNodeModal = ({ isOpen, onClose, onSubmit, node }: RenameNodeModalProps): ReactElement | null => {
  const notify = useNotify();
  const form = useZodForm(nodeTitleSchema, {
    values: { title: node?.title ?? "" },
    resetOptions: { keepDirtyValues: true },
  });

  if (!node) return null;

  const label = node.type === "folder" ? "Folder" : "Document";

  const handleSubmit = async (values: NodeTitleFormValues, sheet: SubmittedSheet): Promise<void> => {
    const title = values.title.trim();
    try {
      if (title !== node.title) await onSubmit(title);
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, "Failed to rename");
      sheet.showError(message);
      notify.error(message);
    }
  };

  return (
    <FormSheet
      form={form}
      recordKey={node._id}
      onSubmit={handleSubmit}
      isOpen={isOpen}
      onClose={onClose}
      title={`Rename ${label}`}
      size="sm"
      bodyClassName="p-6"
      fieldStyles={FIELD_STYLES}
      isFooterPinned
      footer={({ submitProps, isBusy }) => (
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button {...submitProps} loading={isBusy} className="flex-1">
            Save
          </Button>
        </div>
      )}
    >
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

export default RenameNodeModal;
