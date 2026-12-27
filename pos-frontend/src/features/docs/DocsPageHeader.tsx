import type { ReactElement } from "react";
import { MdAdd, MdChevronLeft, MdCreateNewFolder, MdMenuBook } from "react-icons/md";
import BackButton from "@/components/shared/BackButton";
import { Button } from "@/shared/ui/Button";
import DocsActionsMenu from "./DocsActionsMenu";
import DocsCreateMenu from "./DocsCreateMenu";

interface DocsBrowseHeaderProps {
  showDocView: boolean;
  isAdmin: boolean;
  onLeaveDocs: () => void;
  onCreateFolder: () => void;
  onCreateDoc: () => void;
}

/** The title bar: full on mobile's browse view, always visible on desktop. */
export const DocsBrowseHeader = ({ showDocView, isAdmin, onLeaveDocs, onCreateFolder, onCreateDoc }: DocsBrowseHeaderProps): ReactElement => (
  <div className={`flex items-center justify-between mb-4 lg:mb-6 gap-3 ${showDocView ? "hidden lg:flex" : "flex"}`}>
    <div className="flex items-center gap-3 min-w-0">
      <BackButton onClick={onLeaveDocs} />
      <div className="flex items-center gap-2 min-w-0">
        <MdMenuBook size={22} className="text-brand shrink-0" />
        <h1 className="text-xl lg:text-2xl font-semibold text-content truncate">Documentation</h1>
      </div>
    </div>

    {isAdmin && (
      <>
        <div className="hidden lg:flex items-center gap-2">
          <Button variant="secondary" size="sm" icon={<MdCreateNewFolder size={16} />} onClick={onCreateFolder}>
            Folder
          </Button>
          <Button variant="primary" size="sm" icon={<MdAdd size={16} />} onClick={onCreateDoc}>
            Document
          </Button>
        </div>
        <DocsCreateMenu onCreateFolder={onCreateFolder} onCreateDoc={onCreateDoc} />
      </>
    )}
  </div>
);

interface DocsMobileDocHeaderProps {
  title?: string;
  showEditor: boolean;
  isPublished: boolean;
  isDirty: boolean;
  saveLoading: boolean;
  deleteLoading: boolean;
  onBackToBrowse: () => void;
  onSave: () => void;
  onPublish: () => void;
  onUnpublish: () => void;
  onRename: () => void;
  onDelete: () => void;
}

/** The mobile-only header shown while viewing a document: back to browse, title, and the actions menu. */
export const DocsMobileDocHeader = ({
  title,
  showEditor,
  isPublished,
  isDirty,
  saveLoading,
  deleteLoading,
  onBackToBrowse,
  onSave,
  onPublish,
  onUnpublish,
  onRename,
  onDelete,
}: DocsMobileDocHeaderProps): ReactElement => (
  <div className="flex lg:hidden items-center justify-between mb-4 gap-2">
    <button type="button" onClick={onBackToBrowse} className="flex items-center gap-1 text-brand text-sm font-medium shrink-0">
      <MdChevronLeft size={22} />
      Browse
    </button>
    <h2 className="text-base font-semibold text-content truncate flex-1 text-center px-2">{title || "Document"}</h2>
    {showEditor ? (
      <DocsActionsMenu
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
    ) : (
      <span className="w-10 shrink-0" />
    )}
  </div>
);
