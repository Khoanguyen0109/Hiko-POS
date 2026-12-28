import type { Middleware, UnknownAction } from "@reduxjs/toolkit";
import type { Refetch } from "@/shared/ui/form/openSheets";
import { baseApi } from "./baseApi";

/** A form must not stay locked for longer because of a slow answer. */
const MAX_WAIT_MS = 10_000;

/** The parts of the state of RTK Query that this file needs. */
export interface ApiState {
  queries: Partial<Record<string, { status: string }>>;
  mutations: Partial<Record<string, { status: string }>>;
  /** The keys of the queries per type and id of their tags. */
  provided: Partial<Record<string, Partial<Record<string, string[]>>>>;
}

/** The part of a running query that this file needs. */
interface RunningQuery extends PromiseLike<{ isError: boolean }> {
  queryCacheKey: string;
  refetch: () => unknown;
}

type RunningThunk = ReturnType<
  typeof baseApi.util.getRunningQueriesThunk | typeof baseApi.util.getRunningMutationsThunk
>;
type Dispatch = (action: UnknownAction | RunningThunk) => unknown;

const isIdle = ({ queries, mutations }: ApiState): boolean =>
  ![...Object.values(queries), ...Object.values(mutations)].some((request) => request?.status === "pending");

let isRefetchDelayed = false;

/**
 * Notices when a refetch has to wait: RTK Query starts what a mutation made outdated only when no
 * query and no mutation runs.
 */
export const delayedRefetchMiddleware: Middleware = ({ getState }) => (next) => (action) => {
  const result = next(action);
  const { type } = action as UnknownAction;
  if (type.startsWith(`${baseApi.reducerPath}/execute`) && !type.endsWith("/pending")) {
    const state = (getState() as Record<string, ApiState>)[baseApi.reducerPath];
    if (isIdle(state)) isRefetchDelayed = false;
    else if (type.includes("/executeMutation/")) isRefetchDelayed = true;
  }
  return result;
};

/** Tags such as "LIST", "OVERVIEW" or "TREE" name no record; neither does a tag without an id. */
const namesNoRecord = (tagId: string): boolean => /^[A-Z-]+$/.test(tagId) || tagId.startsWith("__");

/**
 * Whether a query can show the values of a record, by the tags of its last answer. A list whose
 * tags name no records counts for every record of its kind, because it may contain this one.
 */
export const showsRecord = (provided: ApiState["provided"], queryKey: string, recordKey: string): boolean => {
  // Keys of forms and tags can have a prefix before the id, such as "stores:" and "STORES-".
  const recordIds = recordKey.split(/[:-]/).filter(Boolean);
  const isOfRecord = (tagId: string): boolean => recordIds.includes(tagId.split("-").at(-1) ?? "");
  const tags = Object.entries(provided).flatMap(([type, queryKeys = {}]) =>
    Object.keys(queryKeys)
      .filter((id) => queryKeys[id]?.includes(queryKey))
      .map((id) => ({ type, id }))
  );
  if (tags.some(({ id }) => isOfRecord(id))) return true;
  if (!tags.every(({ id }) => namesNoRecord(id))) return false;
  const recordTypes = Object.keys(provided).filter((type) => Object.keys(provided[type] ?? {}).some(isOfRecord));
  return tags.some(({ type }) => recordTypes.length === 0 || recordTypes.includes(type));
};

/**
 * Creates the function that waits, after a save, until the queries that show the record have their
 * new data. It resolves to null then, or to a function that tries again when one failed or took
 * too long.
 */
export const createRefetch = (
  dispatch: Dispatch,
  getApiState: () => ApiState
): ((recordKey: string) => ReturnType<Refetch>) => {
  const getRunningMutations = (): PromiseLike<unknown>[] =>
    dispatch(baseApi.util.getRunningMutationsThunk()) as PromiseLike<unknown>[];

  const waitForRefetch = async (recordKey: string): ReturnType<Refetch> => {
    let isLate = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<void>((resolve) => {
      timer = setTimeout(() => {
        isLate = true;
        resolve();
      }, MAX_WAIT_MS);
    });
    // By query, so that a later answer replaces a failure.
    const failed = new Map<string, RunningQuery>();
    const settle = async (query: RunningQuery): Promise<void> => {
      const { isError } = await query;
      if (isError) failed.set(query.queryCacheKey, query);
      else failed.delete(query.queryCacheKey);
    };
    // Before the answer, because a failure removes the ids from the tags of a list.
    const getRunningOfRecord = (): RunningQuery[] => {
      const running = dispatch(baseApi.util.getRunningQueriesThunk()) as RunningQuery[];
      const { provided } = getApiState();
      return running.filter(({ queryCacheKey }) => showsRecord(provided, queryCacheKey, recordKey));
    };
    /** What the refetch of the record still waits for. */
    const getDelaying = (): PromiseLike<unknown>[] =>
      isRefetchDelayed
        ? [...(dispatch(baseApi.util.getRunningQueriesThunk()) as RunningQuery[]), ...getRunningMutations()]
        : [];

    let running = getRunningOfRecord();
    let delaying = getDelaying();
    while (running.length + delaying.length > 0 && !isLate) {
      await Promise.race([Promise.all([...running.map(settle), ...delaying]), limit]);
      running = getRunningOfRecord();
      delaying = getDelaying();
    }
    clearTimeout(timer);
    // RTK Query tells the components about an answer up to a frame later. Any other action does it
    // at once, so that a form has the new values before it is unlocked.
    dispatch({ type: "refetches/settled" });

    const missing = [...failed.values(), ...running];
    if (missing.length === 0 && delaying.length === 0) return null;
    return () => {
      // The page may have loaded them again since.
      const { queries } = getApiState();
      missing
        .filter(({ queryCacheKey }) => queries[queryCacheKey]?.status !== "fulfilled")
        .forEach((query) => query.refetch());
      return waitForRefetch(recordKey);
    };
  };

  return waitForRefetch;
};
