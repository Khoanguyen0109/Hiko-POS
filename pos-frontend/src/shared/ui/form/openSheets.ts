/** What a save can do with a sheet that shows its record. */
interface OpenSheet {
  close: () => void;
  showError: (message: string) => void;
  setIsLocked: (isLocked: boolean) => void;
}

// Outside React, because many pages remove a form when it closes: the save must find the next one.
const openSheets = new Map<string, OpenSheet>();
const savingKeys = new Set<string>();

/**
 * Waits for the data that a save made outdated. Resolves to null once it is there, or to a function
 * that tries again.
 */
export type Refetch = () => Promise<Refetch | null>;

/** What happens to the data of a record after its save. */
interface RecordRefetch {
  /** Set when it failed or took too long. */
  retry: Refetch | null;
  /** The sheet that was opened meanwhile, and shows the values from before the save. */
  lockedSheet: OpenSheet | null;
}

export const OUTDATED_MESSAGE =
  "The latest values could not be loaded, so this form may show old ones. Check every field before you save.";

const refetches = new Map<string, RecordRefetch>();
let refetchAfterSave: (recordKey: string) => ReturnType<Refetch> = () => Promise.resolve(null);

/** The store sets this, so that the forms do not depend on it. */
export const setRefetchAfterSave = (refetch: typeof refetchAfterSave): void => {
  refetchAfterSave = refetch;
};

/** Keeps a sheet of the record that is opened meanwhile locked, but not after a failure. */
const trackRefetch = async (recordKey: string, refetch: Refetch, lockedSheet: OpenSheet | null): Promise<void> => {
  const current: RecordRefetch = { retry: null, lockedSheet };
  refetches.set(recordKey, current);
  const retry = await refetch();
  // A later save of the record waits for its own data.
  if (refetches.get(recordKey) !== current) return;
  if (retry) refetches.set(recordKey, { retry, lockedSheet: null });
  else refetches.delete(recordKey);

  const sheet = current.lockedSheet;
  if (!sheet || openSheets.get(recordKey) !== sheet) return;
  sheet.setIsLocked(false);
  if (retry) sheet.showError(OUTDATED_MESSAGE);
};

/**
 * Registers an opened sheet. It is locked while an earlier save of its record runs, and then until
 * the saved values are loaded: saving the old ones would undo that save. Returns the cleanup.
 */
export const registerSheet = (recordKey: string, sheet: OpenSheet): (() => void) => {
  openSheets.set(recordKey, sheet);
  const refetch = refetches.get(recordKey);
  sheet.setIsLocked(savingKeys.has(recordKey) || refetch !== undefined);
  if (refetch?.retry) void trackRefetch(recordKey, refetch.retry, sheet);
  else if (refetch) refetch.lockedSheet = sheet;
  return () => {
    if (openSheets.get(recordKey) === sheet) openSheets.delete(recordKey);
    sheet.setIsLocked(false);
  };
};

export const getOpenSheet = (recordKey: string | null): OpenSheet | undefined =>
  recordKey === null ? undefined : openSheets.get(recordKey);

/** Runs a save. A sheet of the same record that is opened meanwhile is locked until it ends. */
export const runSave = async (recordKey: string | null, save: () => Promise<void> | void): Promise<void> => {
  if (recordKey !== null) savingKeys.add(recordKey);
  try {
    await save();
  } finally {
    if (recordKey !== null) {
      savingKeys.delete(recordKey);
      getOpenSheet(recordKey)?.setIsLocked(false);
      void trackRefetch(recordKey, () => refetchAfterSave(recordKey), null);
    }
  }
};
