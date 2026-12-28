import type { ReactElement } from "react";

interface ActionButtonProps {
  onClick: () => void;
}

export const EditButton = ({ onClick }: ActionButtonProps): ReactElement => (
  <button type="button" onClick={onClick} className="px-3 py-1 text-xs bg-surface-input text-content hover:bg-line border border-line rounded transition-colors">
    Edit
  </button>
);

export const CancelButton = ({ onClick }: ActionButtonProps): ReactElement => (
  <button onClick={onClick} className="px-3 py-1 text-xs bg-red-900/30 text-red-400 hover:bg-red-900/50 border border-red-800 rounded transition-colors">
    Cancel
  </button>
);
