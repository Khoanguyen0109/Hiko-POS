import type { UnknownAction } from "@reduxjs/toolkit";
import type { Refetch } from "@/shared/ui/form/openSheets";
import { baseApi } from "./baseApi";

/** A form must not stay locked for longer because of a slow answer. */
const MAX_WAIT_MS = 10_000;

/** The part of a running query that this file needs. */
interface RunningQuery extends PromiseLike<{ isError: boolean }> {
  queryCacheKey: string;
  refetch: () => unknown;
}

type RunningThunk = ReturnType<
  typeof baseApi.util.getRunningQueriesThunk | typeof baseApi.util.getRunningMutationsThunk
>;
type Dispatch = (action: UnknownAction | RunningThunk) => unknown;

/**
 * Waits until the queries that a save made outdated have their new data. Resolves to null then, or
 * to a function that tries again when one failed or took too long.
 */
export const createRefetch = (dispatch: Dispatch): Refetch => {
  const getRunning = (): RunningQuery[] =>
    dispatch(baseApi.util.getRunningQueriesThunk()) as RunningQuery[];
  const getRunningMutations = (): PromiseLike<unknown>[] =>
    dispatch(baseApi.util.getRunningMutationsThunk()) as PromiseLike<unknown>[];

  const waitForRefetch: Refetch = async () => {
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

    // More than once: RTK Query starts the refetch only when no other query or mutation runs.
    let running = getRunning();
    let mutations = getRunningMutations();
    while (running.length + mutations.length > 0 && !isLate) {
      await Promise.race([Promise.all([...running.map(settle), ...mutations]), limit]);
      running = getRunning();
      mutations = getRunningMutations();
    }
    clearTimeout(timer);
    // RTK Query tells the components about an answer up to a frame later. Any other action does it
    // at once, so that a form has the new values before it is unlocked.
    dispatch({ type: "refetches/settled" });

    const missing = [...failed.values(), ...running];
    // With a mutation still running, the refetch may not have started.
    if (missing.length === 0 && mutations.length === 0) return null;
    return () => {
      missing.forEach((query) => query.refetch());
      return waitForRefetch();
    };
  };

  return waitForRefetch;
};
