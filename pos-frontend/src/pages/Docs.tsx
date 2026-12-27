import type { ReactElement } from "react";
import CreateNodeModal from "@/components/docs/CreateNodeModal";
import { DocsBrowseHeader, DocsMobileDocHeader } from "@/components/docs/DocsPageHeader";
import { DocsContentPanel } from "@/components/docs/DocsContentPanel";
import { DocsTreePanel } from "@/components/docs/DocsTreePanel";
import RenameNodeModal from "@/components/docs/RenameNodeModal";
import { useDocsData } from "@/components/docs/useDocsData";
import FullScreenLoader from "@/components/shared/FullScreenLoader";
import { isFolderNode } from "@/constants/docs";

const Docs = (): ReactElement => {
  const data = useDocsData();

  if (data.treeLoading && !data.tree.length) {
    return <FullScreenLoader />;
  }

  return (
    <section className="bg-surface-raised min-h-[calc(100vh-80px)] pb-24 px-4 py-4 md:py-6 md:px-8">
      <DocsBrowseHeader
        showDocView={data.showDocView}
        isAdmin={data.isAdmin}
        onLeaveDocs={data.handleLeaveDocs}
        onCreateFolder={() => data.setCreateModal("folder")}
        onCreateDoc={() => data.setCreateModal("doc")}
      />

      {data.showDocView && (
        <DocsMobileDocHeader
          title={data.selectedDoc?.title}
          showEditor={data.showEditor}
          isPublished={data.isPublished}
          isDirty={data.isDirty}
          saveLoading={data.saveLoading}
          deleteLoading={data.deleteLoading}
          onBackToBrowse={data.handleBackToBrowse}
          onSave={() => void data.handleSave()}
          onPublish={() => void data.handlePublish()}
          onUnpublish={() => void data.handleUnpublish()}
          onRename={() => data.selectedDoc && data.openRenameModal(data.selectedDoc)}
          onDelete={() => void data.handleDelete()}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4 min-h-[500px] lg:min-h-[600px]">
        <DocsTreePanel
          tree={data.tree}
          treeLoading={data.treeLoading}
          docId={data.docId}
          selectedFolderId={data.selectedFolderId}
          selectedFolderNode={data.selectedFolderNode}
          isRootSelected={data.isRootSelected}
          isAdmin={data.isAdmin}
          renameLoading={data.renameLoading}
          deleteLoading={data.deleteLoading}
          showDocView={data.showDocView}
          onSelectDoc={data.handleSelectDoc}
          onSelectFolder={data.handleSelectFolder}
          onSelectRoot={data.handleSelectRoot}
          onRename={data.openRenameModal}
          onDelete={(node) => void data.handleDelete(node)}
          onRenameSelectedFolder={data.handleRenameSelectedFolder}
          onDeleteSelectedFolder={data.handleDeleteSelectedFolder}
        />

        <DocsContentPanel
          docId={data.docId}
          showBrowseView={data.showBrowseView}
          docLoading={data.docLoading}
          selectedDoc={data.selectedDoc}
          isAdmin={data.isAdmin}
          isDocSelected={data.isDocSelected}
          isPublished={data.isPublished}
          isDirty={data.isDirty}
          isFolder={Boolean(data.selectedDoc && isFolderNode(data.selectedDoc))}
          showEditor={data.showEditor}
          showViewer={data.showViewer}
          editTitle={data.editTitle}
          editContent={data.editContent}
          saveLoading={data.saveLoading}
          deleteLoading={data.deleteLoading}
          renameLoading={data.renameLoading}
          onBackToBrowse={data.handleBackToBrowse}
          onTitleChange={data.handleTitleChange}
          onContentChange={data.handleContentChange}
          onSave={() => void data.handleSave()}
          onPublish={() => void data.handlePublish()}
          onUnpublish={() => void data.handleUnpublish()}
          onRename={() => data.selectedDoc && data.openRenameModal(data.selectedDoc)}
          onDelete={() => void data.handleDelete()}
        />
      </div>

      <CreateNodeModal
        isOpen={!!data.createModal}
        onClose={() => data.setCreateModal(null)}
        onSubmit={data.handleCreate}
        type={data.createModal || "doc"}
        parentTitle={data.getCreateParentTitle()}
      />

      <RenameNodeModal isOpen={!!data.renameNode} onClose={() => data.setRenameNode(null)} onSubmit={data.handleRename} node={data.renameNode} />
    </section>
  );
};

export default Docs;
