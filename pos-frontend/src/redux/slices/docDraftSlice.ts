import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { docsApi } from "@/features/docs/api";
import type { AppDispatch, RootState } from "../store";
import { logoutUser, removeUser } from "./userSlice";

/*
 * Which text of a document wins:
 * 1. A draft: what the user changed, by field, until a save of exactly that text has succeeded. It
 *    does not depend on the page, so it survives leaving and a save that failed.
 * 2. Without a draft, the newest version of the server by `updatedAt`, from a read or from the
 *    answer to a change. The cache of `getDocById` holds that one, and refuses an older one.
 * 3. The requests that change a document run one after another, so they take effect in the order in
 *    which the user made them. A save sends the draft as it is when its turn comes.
 */

type DocDraft = { title?: string; content?: string };

interface DocDraftState {
  /** By document id. */
  drafts: Partial<Record<string, DocDraft>>;
  savingIds: string[];
}

const initialState: DocDraftState = { drafts: {}, savingIds: [] };

const FIELDS = ["title", "content"] as const;

const docDraftSlice = createSlice({
  name: "docDrafts",
  initialState,
  reducers: {
    editDoc: ({ drafts }, { payload }: PayloadAction<{ id: string; changes: DocDraft }>) => {
      drafts[payload.id] = { ...drafts[payload.id], ...payload.changes };
    },
    /** Without the fields that changed again since `settled`. */
    settleDraft: ({ drafts }, { payload }: PayloadAction<{ id: string; settled: DocDraft }>) => {
      const draft = drafts[payload.id];
      if (!draft) return;
      FIELDS.forEach((field) => {
        if (draft[field] === payload.settled[field]) delete draft[field];
      });
      if (Object.keys(draft).length === 0) delete drafts[payload.id];
    },
    discardDrafts: ({ drafts }, { payload: ids }: PayloadAction<string[]>) => {
      ids.forEach((id) => delete drafts[id]);
    },
    savingStarted: ({ savingIds }, { payload: id }: PayloadAction<string>) => {
      savingIds.push(id);
    },
    savingEnded: ({ savingIds }, { payload: id }: PayloadAction<string>) => {
      savingIds.splice(savingIds.indexOf(id), 1);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(logoutUser.fulfilled, () => initialState)
      .addCase(logoutUser.rejected, () => initialState)
      .addCase(removeUser, () => initialState);
  },
});

const { settleDraft, savingStarted, savingEnded } = docDraftSlice.actions;
export const { editDoc, discardDrafts } = docDraftSlice.actions;
export default docDraftSlice.reducer;

type DocThunk = (dispatch: AppDispatch, getState: () => RootState) => Promise<void>;

/** The end of the last request per document. */
const lastRequests = new Map<string, Promise<void>>();

const runInOrder = (id: string, request: () => Promise<void>): Promise<void> => {
  const result = (lastRequests.get(id) ?? Promise.resolve()).then(request);
  // The next one also runs after a failure, which `result` reports.
  const end = result.catch(() => undefined).then(() => {
    if (lastRequests.get(id) === end) lastRequests.delete(id);
  });
  lastRequests.set(id, end);
  return result;
};

/** Keeps the answer to a change. The cache may have lost the document, or a read may still run. */
const keepVersion = async (dispatch: AppDispatch, id: string, answer: unknown): Promise<void> => {
  if (answer) await dispatch(docsApi.util.upsertQueryData("getDocById", id, answer));
};

const sendDraft = async (id: string, dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
  const draft = getState().docDrafts.drafts[id];
  if (!draft) return;
  dispatch(savingStarted(id));
  try {
    const answer: unknown = await dispatch(docsApi.endpoints.updateDoc.initiate({ id, data: draft })).unwrap();
    await keepVersion(dispatch, id, answer);
    dispatch(settleDraft({ id, settled: draft }));
  } finally {
    dispatch(savingEnded(id));
  }
};

/** Saves what is not saved yet. After a failure it stays as a draft. */
export const saveDraft =
  (id: string): DocThunk =>
  (dispatch, getState) =>
    runInOrder(id, () => sendDraft(id, dispatch, getState));

/** Also for a folder. Replaces a title that was typed before, but not one that is typed meanwhile. */
export const renameDoc =
  (id: string, title: string): DocThunk =>
  (dispatch, getState) => {
    const typedTitle = getState().docDrafts.drafts[id]?.title;
    return runInOrder(id, async () => {
      const answer: unknown = await dispatch(docsApi.endpoints.updateDoc.initiate({ id, data: { title } })).unwrap();
      await keepVersion(dispatch, id, answer);
      if (typedTitle !== undefined) dispatch(settleDraft({ id, settled: { title: typedTitle } }));
    });
  };

/** Publishes the draft too. */
export const publishDoc =
  (id: string): DocThunk =>
  (dispatch, getState) =>
    runInOrder(id, async () => {
      await sendDraft(id, dispatch, getState);
      await keepVersion(dispatch, id, await dispatch(docsApi.endpoints.publishDoc.initiate(id)).unwrap());
    });

export const unpublishDoc =
  (id: string): DocThunk =>
  (dispatch) =>
    runInOrder(id, async () => {
      await keepVersion(dispatch, id, await dispatch(docsApi.endpoints.unpublishDoc.initiate(id)).unwrap());
    });
