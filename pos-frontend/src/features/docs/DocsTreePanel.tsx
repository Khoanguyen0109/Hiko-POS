import type { ReactElement } from "react";
import { MdDelete, MdEdit } from "react-icons/md";
import DocsTree from "./DocsTree";
import type { DocNode } from "@/types/doc";

interface DocsTreePanelProps {
  tree: DocNode[];
  treeLoading: boolean;
  docId?: string;
  selectedFolderId: string;
  selectedFolderNode: DocNode | null;
  isRootSelected: boolean;
  isAdmin: boolean;
  renameLoading: boolean;
  deleteLoading: boolean;
  showDocView: boolean;
  onSelectDoc: (node: DocNode) => void;
  onSelectFolder: (node: DocNode) => void;
  onSelectRoot: () => void;
  onRename: (node: DocNode) => void;
  onDelete: (node: DocNode) => void;
  onRenameSelectedFolder: () => void;
  onDeleteSelectedFolder: () => void;
}

/** The tree of folders and documents, with the actions of the folder selected for a new document. */
export const DocsTreePanel = ({
  tree,
  treeLoading,
  docId,
  selectedFolderId,
  selectedFolderNode,
  isRootSelected,
  isAdmin,
  renameLoading,
  deleteLoading,
  showDocView,
  onSelectDoc,
  onSelectFolder,
  onSelectRoot,
  onRename,
  onDelete,
  onRenameSelectedFolder,
  onDeleteSelectedFolder,
}: DocsTreePanelProps): ReactElement => (
  <aside className={`bg-surface-raised rounded-2xl border border-line overflow-hidden ${showDocView ? "hidden lg:block" : "block"}`}>
    <div className="px-3 py-3 border-b border-line">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-wide text-content-muted">Browse</p>
          <p className="text-xs text-[#888] mt-1 truncate">Create in: {isRootSelected ? "Root" : (selectedFolderNode?.title ?? "—")}</p>
        </div>
        {isAdmin && selectedFolderNode && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              title="Rename folder"
              aria-label="Rename folder"
              onClick={onRenameSelectedFolder}
              disabled={renameLoading}
              className="p-2 rounded-lg text-[#888] hover:text-brand hover:bg-brand-10 transition-colors disabled:opacity-40"
            >
              <MdEdit size={18} />
            </button>
            <button
              type="button"
              title="Delete folder"
              aria-label="Delete folder"
              onClick={onDeleteSelectedFolder}
              disabled={deleteLoading}
              className="p-2 rounded-lg text-[#888] hover:text-red-400 hover:bg-red-900/20 transition-colors disabled:opacity-40"
            >
              <MdDelete size={18} />
            </button>
          </div>
        )}
        {isAdmin && isRootSelected && <span className="text-[10px] uppercase tracking-wide text-content-muted shrink-0">Root</span>}
      </div>
    </div>
    <div className="max-h-[calc(100vh-180px)] lg:max-h-[calc(100vh-220px)] overflow-y-auto">
      <DocsTree
        tree={tree}
        selectedId={docId}
        selectedFolderId={selectedFolderId}
        onSelect={onSelectDoc}
        onSelectFolder={onSelectFolder}
        onSelectRoot={onSelectRoot}
        onRename={isAdmin ? onRename : undefined}
        onDelete={isAdmin ? onDelete : undefined}
        isAdmin={isAdmin}
        loading={treeLoading}
      />
    </div>
  </aside>
);
