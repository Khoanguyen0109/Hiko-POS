import type { ReactElement } from "react";
import { MdWarning } from "react-icons/md";
import { BottomSheet } from "./BottomSheet";
import { Button } from "./Button";

interface DeleteConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  loading?: boolean;
}

export const DeleteConfirmationModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = "Delete",
  cancelText = "Cancel",
  loading = false,
}: DeleteConfirmationModalProps): ReactElement => {
  const headerTitle = (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-900/20">
        <MdWarning size={20} className="text-red-400" />
      </div>
      <h2 className="text-xl font-semibold text-content">{title}</h2>
    </div>
  );

  const footer = (
    <div className="flex items-center gap-3">
      <Button variant="secondary" onClick={onClose} disabled={loading} className="flex-1">
        {cancelText}
      </Button>
      <Button variant="danger" onClick={onConfirm} loading={loading} className="flex-1">
        {loading ? "Deleting..." : confirmText}
      </Button>
    </div>
  );

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={headerTitle}
      size="sm"
      footer={footer}
      bodyClassName="p-6"
    >
      <p className="text-sm leading-relaxed text-content-muted">{message}</p>
    </BottomSheet>
  );
};
