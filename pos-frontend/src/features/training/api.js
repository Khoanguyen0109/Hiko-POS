import { baseApi } from "@/redux/api/baseApi";
import { isTimeoutError } from "@/shared/lib/requestTimeout";

const CONTEXT_TAG = { type: "Training", id: "CONTEXT" };
const CHECKLISTS_TAG = { type: "Training", id: "CHECKLISTS" };
const ME_TAG = { type: "Training", id: "ME" };
const TEAM_TAG = { type: "Training", id: "TEAM" };
const TRAINEES_TAG = { type: "Training", id: "TRAINEES" };

const memberTag = (userId) => ({ type: "Training", id: `MEMBER-${userId}` });

const summaryTags = [TEAM_TAG, TRAINEES_TAG];

/** A success replaces the detail with the answer. After a timeout there is none, so fetch all. */
const tagsAfterSave = (tags) => (_result, error) =>
  isTimeoutError(error) ? ["Training"] : tags;

const selectMyTraining = (getState) =>
  baseApi.endpoints.getMyTraining.select()(getState())?.data;

const applyCheck = (detail, itemId, checked) => {
  if (!detail) return;
  const checkedAt = checked ? new Date().toISOString() : null;

  const selfItem = detail.self?.items?.find((item) => item._id === itemId);
  if (selfItem) {
    if (selfItem.checked !== checked) {
      detail.self.checked += checked ? 1 : -1;
    }
    selfItem.checked = checked;
    selfItem.checkedAt = checkedAt;
    if (!checked) selfItem.checkedBy = null;
    return;
  }

  for (const day of detail.day?.days || []) {
    const dayItem = day.items?.find((item) => item._id === itemId);
    if (!dayItem) continue;
    if (dayItem.checked !== checked) {
      detail.day.checkedItems += checked ? 1 : -1;
    }
    dayItem.checked = checked;
    dayItem.checkedAt = checkedAt;
    if (!checked) dayItem.checkedBy = null;
    return;
  }
};

// A member's detail can live in two caches: getMemberTraining(userId) and,
// when the member is the signed-in user, getMyTraining.
const patchDetailCaches = (dispatch, getState, userId, recipe) => {
  const patches = [];
  if (userId) {
    patches.push(
      dispatch(baseApi.util.updateQueryData("getMemberTraining", userId, recipe))
    );
  }
  const mine = selectMyTraining(getState);
  if (mine && (!userId || mine.user?._id === userId)) {
    patches.push(
      dispatch(baseApi.util.updateQueryData("getMyTraining", undefined, recipe))
    );
  }
  return patches;
};

const replaceDetailOnSuccess = async (
  userId,
  { dispatch, getState, queryFulfilled },
  optimisticPatches = []
) => {
  try {
    const { data } = await queryFulfilled;
    patchDetailCaches(dispatch, getState, userId || data?.user?._id, () => data);
  } catch {
    optimisticPatches.forEach((patch) => patch.undo());
  }
};

export const trainingApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getTrainingContext: build.query({
      query: () => ({ url: "/api/training/context", method: "GET" }),
      providesTags: [CONTEXT_TAG],
    }),
    getTrainingChecklists: build.query({
      query: () => ({ url: "/api/training/checklists", method: "GET" }),
      providesTags: [CHECKLISTS_TAG],
    }),
    saveTrainingChecklist: build.mutation({
      query: ({ type, items }) => ({
        url: `/api/training/checklists/${type}`,
        method: "PUT",
        data: { items },
      }),
      invalidatesTags: ["Training"],
    }),
    getMyTraining: build.query({
      query: () => ({ url: "/api/training/me", method: "GET" }),
      providesTags: [ME_TAG],
    }),
    toggleMySelfItem: build.mutation({
      query: ({ itemId, checked }) => ({
        url: `/api/training/me/self/${itemId}`,
        method: "PATCH",
        data: { checked },
      }),
      async onQueryStarted({ itemId, checked }, api) {
        const myUserId = selectMyTraining(api.getState)?.user?._id;
        const patches = patchDetailCaches(
          api.dispatch,
          api.getState,
          myUserId,
          (draft) => applyCheck(draft, itemId, checked)
        );
        await replaceDetailOnSuccess(myUserId, api, patches);
      },
      invalidatesTags: tagsAfterSave(summaryTags),
    }),
    getTeamTraining: build.query({
      query: () => ({ url: "/api/training/team", method: "GET" }),
      providesTags: [TEAM_TAG],
    }),
    getTraineesTraining: build.query({
      query: () => ({ url: "/api/training/trainees", method: "GET" }),
      providesTags: [TRAINEES_TAG],
    }),
    getMemberTraining: build.query({
      query: (userId) => ({ url: `/api/training/members/${userId}`, method: "GET" }),
      providesTags: (_result, _error, userId) => [memberTag(userId)],
    }),
    updateTrainingAssignment: build.mutation({
      query: ({ userId, startDate, buddyIds }) => ({
        url: `/api/training/members/${userId}/assignment`,
        method: "PATCH",
        data: { startDate, buddyIds },
      }),
      async onQueryStarted({ userId }, api) {
        await replaceDetailOnSuccess(userId, api);
      },
      invalidatesTags: tagsAfterSave([...summaryTags, CONTEXT_TAG]),
    }),
    toggleMemberTrainingItem: build.mutation({
      query: ({ userId, itemId, checked }) => ({
        url: `/api/training/members/${userId}/items/${itemId}`,
        method: "PATCH",
        data: { checked },
      }),
      async onQueryStarted({ userId, itemId, checked }, api) {
        const patches = patchDetailCaches(
          api.dispatch,
          api.getState,
          userId,
          (draft) => applyCheck(draft, itemId, checked)
        );
        await replaceDetailOnSuccess(userId, api, patches);
      },
      invalidatesTags: tagsAfterSave(summaryTags),
    }),
  }),
});

export const {
  useGetTrainingContextQuery,
  useGetTrainingChecklistsQuery,
  useSaveTrainingChecklistMutation,
  useGetMyTrainingQuery,
  useToggleMySelfItemMutation,
  useGetTeamTrainingQuery,
  useGetTraineesTrainingQuery,
  useGetMemberTrainingQuery,
  useUpdateTrainingAssignmentMutation,
  useToggleMemberTrainingItemMutation,
} = trainingApi;
