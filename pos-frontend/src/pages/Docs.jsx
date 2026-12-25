import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { skipToken } from "@reduxjs/toolkit/query/react";
import { useNavigate, useParams } from "react-router-dom";
import {
  MdAdd,
  MdChevronLeft,
  MdCreateNewFolder,
  MdDelete,
  MdEdit,
  MdMenuBook,
  MdPublish,
  MdUnpublished,
} from "react-icons/md";
import BackButton from "../components/shared/BackButton";
import FullScreenLoader from "../components/shared/FullScreenLoader";
import { Button } from "@/shared/ui/Button";
import DocsTree from "../components/docs/DocsTree";
import DocsEditor from "../components/docs/DocsEditor";
import DocsViewer from "../components/docs/DocsViewer";
import CreateNodeModal from "../components/docs/CreateNodeModal";
import RenameNodeModal from "../components/docs/RenameNodeModal";
import DocsActionsMenu from "../components/docs/DocsActionsMenu";
import DocsCreateMenu from "../components/docs/DocsCreateMenu";
import {
  useGetDocTreeQuery,
  useGetDocByIdQuery,
  useCreateFolderMutation,
  useCreateDocMutation,
  useDeleteDocNodeMutation,
} from "../redux/api/endpoints";
import {
  discardDrafts,
  editDoc,
  publishDoc,
  renameDoc,
  saveDraft,
  unpublishDoc,
} from "../redux/slices/docDraftSlice";
import { unwrapList } from "../redux/api/queryResult";
import { ROUTES } from "../constants";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import {
  DOCS_ROOT_ID,
  getDocApiNode,
  isDocNode,
  isFolderNode,
} from "../constants/docs";
import { useConfirm } from "@/shared/hooks/useConfirm";
import { useEditedRecord } from "@/shared/hooks/useEditedRecord";
import { useNotify } from "@/shared/hooks/useNotify";

const findNodeById = (nodes, id) => {
  for (const node of nodes) {
    if (String(node._id) === String(id)) return node;
    if (node.children?.length) {
      const found = findNodeById(node.children, id);
      if (found) return found;
    }
  }
  return null;
};

const flattenNodes = (nodes) => nodes.flatMap((node) => [node, ...flattenNodes(node.children ?? [])]);

const Docs = () => {
  const notify = useNotify();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { docId } = useParams();
  const { isAdmin } = useAuthRole();

  const { data: treeResult, isLoading: treeLoading } = useGetDocTreeQuery();
  const tree = Array.isArray(treeResult) ? treeResult : unwrapList(treeResult);
  const [renameNode, setRenameNode] = useEditedRecord(flattenNodes(tree));
  // `data` would still hold the previous document while the next one loads.
  const { currentData: docResult, isFetching: docFetching } = useGetDocByIdQuery(docId ?? skipToken);
  const selectedDoc = docId ? getDocApiNode(docResult) : null;
  const docLoading = docFetching && !selectedDoc;
  // The rule for which text wins is in docDraftSlice.
  const draft = useSelector((state) => state.docDrafts.drafts[docId]);
  const saveLoading = useSelector((state) => state.docDrafts.savingIds.includes(docId));
  const isDirty = Boolean(draft);
  const editTitle = draft?.title ?? selectedDoc?.title ?? "";
  const editContent = draft?.content ?? selectedDoc?.content ?? "";
  const [createFolder] = useCreateFolderMutation();
  const [createDoc] = useCreateDocMutation();
  const [deleteDocNode, { isLoading: deleteLoading }] = useDeleteDocNodeMutation();
  const openDocIdRef = useRef(docId);
  openDocIdRef.current = docId;

  const [selectedFolderId, setSelectedFolderId] = useState(DOCS_ROOT_ID);
  const [selectedFolderTitle, setSelectedFolderTitle] = useState("Root");
  const [createModal, setCreateModal] = useState(null);
  const [renameLoading, setRenameLoading] = useState(false);
  useEffect(() => {
    document.title = "POS | Documentation";
  }, []);

  useEffect(() => {
    if (!docId) return undefined;
    // Leaving a document saves what is not saved yet, on whatever way the user leaves.
    return () => {
      dispatch(saveDraft(docId)).catch((error) => notify.error(error, "Failed to save"));
    };
  }, [docId, dispatch, notify]);

  const handleBackToBrowse = () => navigate(ROUTES.DOCS);

  const handleSelectDoc = (node) => navigate(`${ROUTES.DOCS}/${node._id}`);

  const handleLeaveDocs = () => navigate(-1);

  const handleSelectFolder = (node) => {
    setSelectedFolderId(node._id);
    setSelectedFolderTitle(node.title);
  };

  const handleSelectRoot = () => {
    setSelectedFolderId(DOCS_ROOT_ID);
    setSelectedFolderTitle("Root");
  };

  const getParentId = () =>
    selectedFolderId === DOCS_ROOT_ID ? null : selectedFolderId;

  const getCreateParentTitle = () => selectedFolderTitle || "Root";

  // RenameNodeModal closes itself, and shows the error when this fails.
  const handleRename = async (newTitle) => {
    if (!renameNode?._id) return;
    setRenameLoading(true);
    try {
      await dispatch(renameDoc(renameNode._id, newTitle));
      notify.success("Renamed successfully");

      if (renameNode._id === selectedFolderId) {
        setSelectedFolderTitle(newTitle);
      }
    } finally {
      setRenameLoading(false);
    }
  };

  const openRenameModal = (node) => {
    setRenameNode(node);
  };

  const handleRenameSelectedFolder = () => {
    if (selectedFolderNode) {
      openRenameModal(selectedFolderNode);
    }
  };

  // CreateNodeModal closes itself, and shows the error when this fails.
  const handleCreate = async (title) => {
    const parentId = getParentId();
    if (createModal === "folder") {
      await createFolder({ title, parentId }).unwrap();
      notify.success("Folder created");
    } else {
      const result = await createDoc({ title, parentId, content: "" }).unwrap();
      notify.success("Document created");
      navigate(`${ROUTES.DOCS}/${getDocApiNode(result)._id}`);
    }
  };

  const handleSave = async () => {
    if (!isDirty) return;
    try {
      await dispatch(saveDraft(docId));
      notify.success("Saved");
    } catch (err) {
      notify.error(err, "Failed to save");
    }
  };

  const handlePublish = async () => {
    try {
      await dispatch(publishDoc(docId));
      notify.success("Document published");
    } catch (err) {
      notify.error(err, "Failed to publish");
    }
  };

  const handleUnpublish = async () => {
    try {
      await dispatch(unpublishDoc(docId));
      notify.success("Document unpublished");
    } catch (err) {
      notify.error(err, "Failed to unpublish");
    }
  };

  const handleDelete = async (nodeOverride) => {
    const target = nodeOverride || selectedDoc;
    if (!target?._id) return;

    const isFolder = isFolderNode(target);
    const label = isFolder ? "folder" : "document";
    const cascadeNote = isFolder
      ? " All documents inside will also be removed."
      : "";
    const message = `Delete this ${label} "${target.title}"?${cascadeNote} This can be restored by an administrator later.`;

    const confirmed = await confirm({
      title: `Delete ${label}`,
      message,
      confirmText: "Delete",
      tone: "danger",
    });
    if (!confirmed) return;

    try {
      await deleteDocNode(target._id).unwrap();
      notify.success(isFolder ? "Folder deleted" : "Document deleted");

      if (isFolder && selectedFolderId === target._id) {
        handleSelectRoot();
      }

      // Leaving must not save the text of a deleted document.
      dispatch(discardDrafts(flattenNodes([target]).map((node) => node._id)));
      if (openDocIdRef.current === target._id || isFolder) {
        navigate(ROUTES.DOCS);
      }
    } catch (err) {
      notify.error(err, "Failed to delete");
    }
  };

  const handleDeleteSelectedFolder = () => {
    if (selectedFolderNode) {
      handleDelete(selectedFolderNode);
    }
  };

  const selectedFolderNode =
    selectedFolderId && selectedFolderId !== DOCS_ROOT_ID
      ? findNodeById(tree, selectedFolderId)
      : null;

  const isRootSelected = selectedFolderId === DOCS_ROOT_ID;

  const isDocSelected = Boolean(selectedDoc && isDocNode(selectedDoc));
  const isPublished = selectedDoc?.status === "published";
  const showEditor = isAdmin && isDocSelected;
  const showViewer = !isAdmin && isDocSelected && isPublished;
  const showBrowseView = !docId;
  const showDocView = !!docId;

  const adminActionButtons = showEditor && (
    <>
      {!isPublished && (
        <span className="text-xs px-2 py-1 rounded bg-[#383838] text-content-muted">
          Draft
        </span>
      )}
      <Button
        variant="secondary"
        size="sm"
        onClick={handleSave}
        loading={saveLoading}
        disabled={!isDirty}
      >
        Save Draft
      </Button>
      {!isPublished ? (
        <Button
          variant="success"
          size="sm"
          icon={<MdPublish size={16} />}
          onClick={handlePublish}
          loading={saveLoading}
        >
          Publish
        </Button>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          icon={<MdUnpublished size={16} />}
          onClick={handleUnpublish}
          loading={saveLoading}
        >
          Unpublish
        </Button>
      )}
      <Button
        variant="secondary"
        size="sm"
        icon={<MdEdit size={16} />}
        onClick={() => openRenameModal(selectedDoc)}
      >
        Rename
      </Button>
      <Button
        variant="danger"
        size="sm"
        icon={<MdDelete size={16} />}
        onClick={() => handleDelete()}
        loading={deleteLoading}
      >
        Delete
      </Button>
    </>
  );

  if (treeLoading && !tree.length) {
    return <FullScreenLoader />;
  }

  return (
    <section className="bg-surface-raised min-h-[calc(100vh-80px)] pb-24 px-4 py-4 md:py-6 md:px-8">
      {/* Browse header — mobile full, desktop always */}
      <div
        className={`flex items-center justify-between mb-4 lg:mb-6 gap-3 ${
          showDocView ? "hidden lg:flex" : "flex"
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <BackButton onClick={handleLeaveDocs} />
          <div className="flex items-center gap-2 min-w-0">
            <MdMenuBook size={22} className="text-brand shrink-0" />
            <h1 className="text-xl lg:text-2xl font-semibold text-content truncate">
              Documentation
            </h1>
          </div>
        </div>

        {isAdmin && (
          <>
            <div className="hidden lg:flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={<MdCreateNewFolder size={16} />}
                onClick={() => setCreateModal("folder")}
              >
                Folder
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<MdAdd size={16} />}
                onClick={() => setCreateModal("doc")}
              >
                Document
              </Button>
            </div>
            <DocsCreateMenu
              onCreateFolder={() => setCreateModal("folder")}
              onCreateDoc={() => setCreateModal("doc")}
            />
          </>
        )}
      </div>

      {/* Doc header — mobile only when viewing a doc */}
      {showDocView && (
        <div className="flex lg:hidden items-center justify-between mb-4 gap-2">
          <button
            type="button"
            onClick={handleBackToBrowse}
            className="flex items-center gap-1 text-brand text-sm font-medium shrink-0"
          >
            <MdChevronLeft size={22} />
            Browse
          </button>
          <h2 className="text-base font-semibold text-content truncate flex-1 text-center px-2">
            {selectedDoc?.title || "Document"}
          </h2>
          {showEditor ? (
            <DocsActionsMenu
              isPublished={isPublished}
              isDirty={isDirty}
              saveLoading={saveLoading}
              deleteLoading={deleteLoading}
              onSave={handleSave}
              onPublish={handlePublish}
              onUnpublish={handleUnpublish}
              onRename={() => selectedDoc && openRenameModal(selectedDoc)}
              onDelete={handleDelete}
            />
          ) : (
            <span className="w-10 shrink-0" />
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4 min-h-[500px] lg:min-h-[600px]">
        {/* Tree — browse view on mobile, always visible on desktop */}
        <aside
          className={`bg-surface-raised rounded-2xl border border-line overflow-hidden ${
            showDocView ? "hidden lg:block" : "block"
          }`}
        >
          <div className="px-3 py-3 border-b border-line">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs uppercase tracking-wide text-content-muted">
                  Browse
                </p>
                <p className="text-xs text-[#888] mt-1 truncate">
                  Create in:{" "}
                  {isRootSelected ? "Root" : selectedFolderNode?.title ?? "—"}
                </p>
              </div>
              {isAdmin && selectedFolderNode && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    title="Rename folder"
                    aria-label="Rename folder"
                    onClick={handleRenameSelectedFolder}
                    disabled={renameLoading}
                    className="p-2 rounded-lg text-[#888] hover:text-brand hover:bg-brand-10 transition-colors disabled:opacity-40"
                  >
                    <MdEdit size={18} />
                  </button>
                  <button
                    type="button"
                    title="Delete folder"
                    aria-label="Delete folder"
                    onClick={handleDeleteSelectedFolder}
                    disabled={deleteLoading}
                    className="p-2 rounded-lg text-[#888] hover:text-red-400 hover:bg-red-900/20 transition-colors disabled:opacity-40"
                  >
                    <MdDelete size={18} />
                  </button>
                </div>
              )}
              {isAdmin && isRootSelected && (
                <span className="text-[10px] uppercase tracking-wide text-content-muted shrink-0">
                  Root
                </span>
              )}
            </div>
          </div>
          <div className="max-h-[calc(100vh-180px)] lg:max-h-[calc(100vh-220px)] overflow-y-auto">
            <DocsTree
              tree={tree}
              selectedId={docId}
              selectedFolderId={selectedFolderId}
              onSelect={handleSelectDoc}
              onSelectFolder={handleSelectFolder}
              onSelectRoot={handleSelectRoot}
              onRename={isAdmin ? openRenameModal : undefined}
              onDelete={isAdmin ? handleDelete : undefined}
              isAdmin={isAdmin}
              loading={treeLoading}
            />
          </div>
        </aside>

        {/* Content — doc view on mobile, side panel on desktop */}
        <main
          className={`bg-surface-raised rounded-2xl border border-line p-4 md:p-6 min-h-[400px] ${
            showBrowseView ? "hidden lg:block" : "block"
          }`}
        >
          {docLoading && <FullScreenLoader />}

          {!docId && !docLoading && (
            <div className="hidden lg:flex flex-col items-center justify-center h-full min-h-[360px] text-center text-content-muted">
              <MdMenuBook size={48} className="mb-4 text-[#808080]" />
              <p className="text-lg text-[#d4d4d4]">
                Select a document from the tree
              </p>
              {isAdmin && (
                <p className="text-sm mt-2">
                  Or create a new folder or document to get started
                </p>
              )}
            </div>
          )}

          {docId && !docLoading && !selectedDoc && (
            <div className="flex flex-col items-center justify-center h-full min-h-[360px] text-content-muted">
              <p>Document not found</p>
              <button
                type="button"
                onClick={handleBackToBrowse}
                className="mt-4 text-sm text-brand lg:hidden"
              >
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
                    onChange={(e) => {
                      dispatch(editDoc({ id: docId, changes: { title: e.target.value } }));
                    }}
                    className="flex-1 min-w-0 w-full lg:min-w-[200px] text-lg lg:text-xl font-semibold bg-transparent border-b border-line pb-2 text-content focus:outline-none focus:border-brand"
                  />
                ) : (
                  <h2 className="hidden lg:block text-xl font-semibold text-content">
                    {selectedDoc.title}
                  </h2>
                )}

                <div className="hidden lg:flex items-center gap-2 flex-wrap">
                  {adminActionButtons}
                </div>
              </div>

              {isAdmin && isDocSelected && !isPublished && (
                <span className="lg:hidden inline-block text-xs px-2 py-1 rounded bg-[#383838] text-content-muted">
                  Draft
                </span>
              )}

              {showEditor && docId && (
                <DocsEditor
                  key={docId}
                  content={editContent}
                  onChange={(html) => {
                    dispatch(editDoc({ id: docId, changes: { content: html } }));
                  }}
                />
              )}

              {showViewer && docId && (
                <DocsViewer key={docId} content={editContent} />
              )}

              {isAdmin && isFolderNode(selectedDoc) && (
                <div className="text-center py-8 space-y-4">
                  <p className="text-content-muted text-sm">
                    Folder selected. Create or open a document inside this folder.
                  </p>
                  <div className="flex items-center justify-center gap-2 flex-wrap">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<MdEdit size={16} />}
                      onClick={() => openRenameModal(selectedDoc)}
                      loading={renameLoading}
                    >
                      Rename folder
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      icon={<MdDelete size={16} />}
                      onClick={() => handleDelete(selectedDoc)}
                      loading={deleteLoading}
                    >
                      Delete folder
                    </Button>
                  </div>
                </div>
              )}

              {!isAdmin && isDocSelected && !isPublished && (
                <div className="text-content-muted text-sm py-8 text-center">
                  This document is not available.
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      <CreateNodeModal
        isOpen={!!createModal}
        onClose={() => setCreateModal(null)}
        onSubmit={handleCreate}
        type={createModal || "doc"}
        parentTitle={getCreateParentTitle()}
      />

      <RenameNodeModal
        isOpen={!!renameNode}
        onClose={() => setRenameNode(null)}
        onSubmit={handleRename}
        node={renameNode}
      />
    </section>
  );
};

export default Docs;
