import { useEffect, useRef, useState } from "react";
import { skipToken } from "@reduxjs/toolkit/query/react";
import { useNavigate, useParams } from "react-router-dom";
import {
  useCreateDocMutation,
  useCreateFolderMutation,
  useDeleteDocNodeMutation,
  useGetDocByIdQuery,
  useGetDocTreeQuery,
} from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { discardDrafts, editDoc, publishDoc, renameDoc, saveDraft, unpublishDoc } from "@/redux/slices/docDraftSlice";
import { ROUTES } from "@/constants";
import { DOCS_ROOT_ID, getDocApiNode, isDocNode, isFolderNode } from "@/constants/docs";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import { useConfirm } from "@/shared/hooks/useConfirm";
import { useEditedRecord } from "@/shared/hooks/useEditedRecord";
import { useNotify } from "@/shared/hooks/useNotify";
import type { DocNode } from "@/types/doc";

const findNodeById = (nodes: DocNode[], id: string): DocNode | null => {
  for (const node of nodes) {
    if (String(node._id) === String(id)) return node;
    if (node.children?.length) {
      const found = findNodeById(node.children, id);
      if (found) return found;
    }
  }
  return null;
};

const flattenNodes = (nodes: DocNode[]): DocNode[] => nodes.flatMap((node) => [node, ...flattenNodes(node.children ?? [])]);

export type CreateModalType = "folder" | "doc" | null;

export interface DocsData {
  isAdmin: boolean;
  docId?: string;
  tree: DocNode[];
  treeLoading: boolean;
  renameNode: DocNode | null;
  setRenameNode: (node: DocNode | null) => void;
  selectedDoc: DocNode | null;
  docLoading: boolean;
  isDirty: boolean;
  editTitle: string;
  editContent: string;
  saveLoading: boolean;
  deleteLoading: boolean;
  selectedFolderId: string;
  selectedFolderTitle: string;
  selectedFolderNode: DocNode | null;
  isRootSelected: boolean;
  isDocSelected: boolean;
  isPublished: boolean;
  showEditor: boolean;
  showViewer: boolean;
  showBrowseView: boolean;
  showDocView: boolean;
  createModal: CreateModalType;
  setCreateModal: (type: CreateModalType) => void;
  renameLoading: boolean;
  handleBackToBrowse: () => void;
  handleSelectDoc: (node: DocNode) => void;
  handleLeaveDocs: () => void;
  handleSelectFolder: (node: DocNode) => void;
  handleSelectRoot: () => void;
  getCreateParentTitle: () => string;
  handleRename: (newTitle: string) => Promise<void>;
  openRenameModal: (node: DocNode) => void;
  handleRenameSelectedFolder: () => void;
  handleCreate: (title: string) => Promise<void>;
  handleSave: () => Promise<void>;
  handlePublish: () => Promise<void>;
  handleUnpublish: () => Promise<void>;
  handleDelete: (nodeOverride?: DocNode) => Promise<void>;
  handleDeleteSelectedFolder: () => void;
  handleTitleChange: (title: string) => void;
  handleContentChange: (html: string) => void;
}

/** State and requests behind the docs page: the tree, the selected document or folder, and its draft. */
export const useDocsData = (): DocsData => {
  const notify = useNotify();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { docId } = useParams<{ docId?: string }>();
  const { isAdmin } = useAuthRole();

  const { data: treeResult, isLoading: treeLoading } = useGetDocTreeQuery(undefined) as { data?: unknown; isLoading: boolean };
  const tree = (Array.isArray(treeResult) ? treeResult : unwrapList(treeResult)) as DocNode[];
  const [renameNode, setRenameNode] = useEditedRecord(flattenNodes(tree));
  // `data` would still hold the previous document while the next one loads.
  const { currentData: docResult, isFetching: docFetching } = useGetDocByIdQuery(docId ?? skipToken) as { currentData?: unknown; isFetching: boolean };
  const selectedDoc = docId ? (getDocApiNode(docResult) as DocNode | null) : null;
  const docLoading = docFetching && !selectedDoc;
  // The rule for which text wins is in docDraftSlice.
  const draft = useAppSelector((state) => (docId ? state.docDrafts.drafts[docId] : undefined));
  const saveLoading = useAppSelector((state) => Boolean(docId && state.docDrafts.savingIds.includes(docId)));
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
  const [createModal, setCreateModal] = useState<CreateModalType>(null);
  const [renameLoading, setRenameLoading] = useState(false);

  useEffect(() => {
    document.title = "POS | Documentation";
  }, []);

  useEffect(() => {
    if (!docId) return undefined;
    // Leaving a document saves what is not saved yet, on whatever way the user leaves.
    return () => {
      dispatch(saveDraft(docId)).catch((error: unknown) => notify.error(error, "Failed to save"));
    };
  }, [docId, dispatch, notify]);

  const handleBackToBrowse = (): void => void navigate(ROUTES.DOCS);
  const handleSelectDoc = (node: DocNode): void => void navigate(`${ROUTES.DOCS}/${node._id}`);
  const handleLeaveDocs = (): void => void navigate(-1);

  const handleSelectFolder = (node: DocNode): void => {
    setSelectedFolderId(node._id);
    setSelectedFolderTitle(node.title);
  };

  const handleSelectRoot = (): void => {
    setSelectedFolderId(DOCS_ROOT_ID);
    setSelectedFolderTitle("Root");
  };

  const getParentId = (): string | null => (selectedFolderId === DOCS_ROOT_ID ? null : selectedFolderId);
  const getCreateParentTitle = (): string => selectedFolderTitle || "Root";

  // RenameNodeModal closes itself, and shows the error when this fails.
  const handleRename = async (newTitle: string): Promise<void> => {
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

  const openRenameModal = (node: DocNode): void => {
    setRenameNode(node);
  };

  const selectedFolderNode = selectedFolderId && selectedFolderId !== DOCS_ROOT_ID ? findNodeById(tree, selectedFolderId) : null;

  const handleRenameSelectedFolder = (): void => {
    if (selectedFolderNode) {
      openRenameModal(selectedFolderNode);
    }
  };

  // CreateNodeModal closes itself, and shows the error when this fails.
  const handleCreate = async (title: string): Promise<void> => {
    const parentId = getParentId();
    if (createModal === "folder") {
      await createFolder({ title, parentId }).unwrap();
      notify.success("Folder created");
    } else {
      const result: unknown = await createDoc({ title, parentId, content: "" }).unwrap();
      notify.success("Document created");
      navigate(`${ROUTES.DOCS}/${(getDocApiNode(result) as DocNode)._id}`);
    }
  };

  const handleSave = async (): Promise<void> => {
    if (!isDirty || !docId) return;
    try {
      await dispatch(saveDraft(docId));
      notify.success("Saved");
    } catch (err) {
      notify.error(err, "Failed to save");
    }
  };

  const handlePublish = async (): Promise<void> => {
    if (!docId) return;
    try {
      await dispatch(publishDoc(docId));
      notify.success("Document published");
    } catch (err) {
      notify.error(err, "Failed to publish");
    }
  };

  const handleUnpublish = async (): Promise<void> => {
    if (!docId) return;
    try {
      await dispatch(unpublishDoc(docId));
      notify.success("Document unpublished");
    } catch (err) {
      notify.error(err, "Failed to unpublish");
    }
  };

  const handleDelete = async (nodeOverride?: DocNode): Promise<void> => {
    const target = nodeOverride || selectedDoc;
    if (!target?._id) return;

    const isFolder = isFolderNode(target);
    const label = isFolder ? "folder" : "document";
    const cascadeNote = isFolder ? " All documents inside will also be removed." : "";
    const message = `Delete this ${label} "${target.title}"?${cascadeNote} This can be restored by an administrator later.`;

    const confirmed = await confirm({ title: `Delete ${label}`, message, confirmText: "Delete", tone: "danger" });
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

  const handleDeleteSelectedFolder = (): void => {
    if (selectedFolderNode) {
      void handleDelete(selectedFolderNode);
    }
  };

  const isRootSelected = selectedFolderId === DOCS_ROOT_ID;
  const isDocSelected = Boolean(selectedDoc && isDocNode(selectedDoc));
  const isPublished = selectedDoc?.status === "published";
  const showEditor = isAdmin && isDocSelected;
  const showViewer = !isAdmin && isDocSelected && isPublished;
  const showBrowseView = !docId;
  const showDocView = Boolean(docId);

  const handleTitleChange = (title: string): void => {
    if (docId) dispatch(editDoc({ id: docId, changes: { title } }));
  };
  const handleContentChange = (html: string): void => {
    if (docId) dispatch(editDoc({ id: docId, changes: { content: html } }));
  };

  return {
    isAdmin,
    docId,
    tree,
    treeLoading,
    renameNode,
    setRenameNode,
    selectedDoc,
    docLoading,
    isDirty,
    editTitle,
    editContent,
    saveLoading,
    deleteLoading,
    selectedFolderId,
    selectedFolderTitle,
    selectedFolderNode,
    isRootSelected,
    isDocSelected,
    isPublished,
    showEditor,
    showViewer,
    showBrowseView,
    showDocView,
    createModal,
    setCreateModal,
    renameLoading,
    handleBackToBrowse,
    handleSelectDoc,
    handleLeaveDocs,
    handleSelectFolder,
    handleSelectRoot,
    getCreateParentTitle,
    handleRename,
    openRenameModal,
    handleRenameSelectedFolder,
    handleCreate,
    handleSave,
    handlePublish,
    handleUnpublish,
    handleDelete,
    handleDeleteSelectedFolder,
    handleTitleChange,
    handleContentChange,
  };
};
