import type { ChangeEvent, ReactElement, ReactNode } from "react";
import { MdDelete, MdEdit, MdMenuBook, MdPublish, MdUnpublished } from "react-icons/md";
import FullScreenLoader from "@/components/shared/FullScreenLoader";
import { Button } from "@/shared/ui/Button";
import type { DocNode } from "@/types/doc";
import DocsEditor from "./DocsEditor";
import DocsViewer from "./DocsViewer";

interface AdminActionButtonsProps {
  isPublished: boolean;
  isDirty: boolean;
  saveLoading: boolean;
  deleteLoading: boolean;
  onSave: () => void;
  onPublish: () => void;
  onUnpublish: () => void;
  onRename: () => void;
  onDelete: () => void;
}

const AdminActionButtons = ({ isPublished, isDirty, saveLoading, deleteLoading, onSave, onPublish, onUnpublish, onRename, onDelete }: AdminActionButtonsProps): ReactElement => (
  <>
    {!isPublished && <span className="text-xs px-2 py-1 rounded bg-[#383838] text-content-muted">Draft</span>}
    <Button variant="secondary" size="sm" onClick={onSave} loading={saveLoading} disabled={!isDirty}>
      Save Draft
    </Button>
    {!isPublished ? (
      <Button variant="success" size="sm" icon={<MdPublish size={16} />} onClick={onPublish} loading={saveLoading}>
        Publish
      </Button>
    ) : (
      <Button variant="secondary" size="sm" icon={<MdUnpublished size={16} />} onClick={onUnpublish} loading={saveLoading}>
        Unpublish
      </Button>
    )}
    <Button variant="secondary" size="sm" icon={<MdEdit size={16} />} onClick={onRename}>
      Rename
    </Button>
    <Button variant="danger" size="sm" icon={<MdDelete size={16} />} onClick={onDelete} loading={deleteLoading}>
      Delete
    </Button>
  </>
);

interface DocsContentPanelProps {
  docId?: string;
  showBrowseView: boolean;
  docLoading: boolean;
  selectedDoc: DocNode | null;
  isAdmin: boolean;
  isDocSelected: boolean;
  isPublished: boolean;
  isDirty: boolean;
  isFolder: boolean;
  showEditor: boolean;
  showViewer: boolean;
  editTitle: string;
  editContent: string;
  saveLoading: boolean;
  deleteLoading: boolean;
  renameLoading: boolean;
  onBackToBrowse: () => void;
  onTitleChange: (title: string) => void;
  onContentChange: (html: string) => void;
  onSave: () => void;
  onPublish: () => void;
  onUnpublish: () => void;
  onRename: () => void;
  onDelete: () => void;
}

/** The main panel: the empty state, "not found", or the selected document or folder. */
export const DocsContentPanel = ({
  docId,
  showBrowseView,
  docLoading,
  selectedDoc,
  isAdmin,
  isDocSelected,
  isPublished,
  isDirty,
  isFolder,
  showEditor,
  showViewer,
  editTitle,
  editContent,
  saveLoading,
  deleteLoading,
  renameLoading,
  onBackToBrowse,
  onTitleChange,
  onContentChange,
  onSave,
  onPublish,
  onUnpublish,
  onRename,
  onDelete,
}: DocsContentPanelProps): ReactElement => {
  const adminActionButtons: ReactNode = showEditor && (
    <AdminActionButtons
      isPublished={isPublished}
      isDirty={isDirty}
      saveLoading={saveLoading}
      deleteLoading={deleteLoading}
      onSave={onSave}
      onPublish={onPublish}
      onUnpublish={onUnpublish}
      onRename={onRename}
      onDelete={onDelete}
    />
  );

  return (
    <main className={`bg-surface-raised rounded-2xl border border-line p-4 md:p-6 min-h-[400px] ${showBrowseView ? "hidden lg:block" : "block"}`}>
      {docLoading && <FullScreenLoader />}

      {!docId && !docLoading && (
        <div className="hidden lg:flex flex-col items-center justify-center h-full min-h-[360px] text-center text-content-muted">
          <MdMenuBook size={48} className="mb-4 text-[#808080]" />
          <p className="text-lg text-[#d4d4d4]">Select a document from the tree</p>
          {isAdmin && <p className="text-sm mt-2">Or create a new folder or document to get started</p>}
        </div>
      )}

      {docId && !docLoading && !selectedDoc && (
        <div className="flex flex-col items-center justify-center h-full min-h-[360px] text-content-muted">
          <p>Document not found</p>
          <button type="button" onClick={onBackToBrowse} className="mt-4 text-sm text-brand lg:hidden">
            Back to browse
          </button>
        </div>
      )}

      {selectedDoc && !docLoading && String(selectedDoc._id) === String(docId) && (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            {showEditor ? (
              <input
                type="text"
                value={editTitle}
                onChange={(e: ChangeEvent<HTMLInputElement>) => onTitleChange(e.target.value)}
                className="flex-1 min-w-0 w-full lg:min-w-[200px] text-lg lg:text-xl font-semibold bg-transparent border-b border-line pb-2 text-content focus:outline-none focus:border-brand"
              />
            ) : (
              <h2 className="hidden lg:block text-xl font-semibold text-content">{selectedDoc.title}</h2>
            )}

            <div className="hidden lg:flex items-center gap-2 flex-wrap">{adminActionButtons}</div>
          </div>

          {isAdmin && isDocSelected && !isPublished && (
            <span className="lg:hidden inline-block text-xs px-2 py-1 rounded bg-[#383838] text-content-muted">Draft</span>
          )}

          {showEditor && docId && <DocsEditor key={docId} content={editContent} onChange={onContentChange} />}

          {showViewer && docId && <DocsViewer key={docId} content={editContent} />}

          {isAdmin && isFolder && (
            <div className="text-center py-8 space-y-4">
              <p className="text-content-muted text-sm">Folder selected. Create or open a document inside this folder.</p>
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <Button variant="secondary" size="sm" icon={<MdEdit size={16} />} onClick={onRename} loading={renameLoading}>
                  Rename folder
                </Button>
                <Button variant="danger" size="sm" icon={<MdDelete size={16} />} onClick={onDelete} loading={deleteLoading}>
                  Delete folder
                </Button>
              </div>
            </div>
          )}

          {!isAdmin && isDocSelected && !isPublished && <div className="text-content-muted text-sm py-8 text-center">This document is not available.</div>}
        </div>
      )}
    </main>
  );
};
