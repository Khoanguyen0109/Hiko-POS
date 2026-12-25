/** What a save can do with a sheet that shows its record. */
interface OpenSheet {
  close: () => void;
  showError: (message: string) => void;
  setIsLocked: (isLocked: boolean) => void;
}

// Outside React, because many pages remove a form when it closes: the save must find the next one.
const openSheets = new Map<string, OpenSheet>();
const savingKeys = new Set<string>();

/** Registers an opened sheet, locked while an earlier save of its record runs. Returns the cleanup. */
export const registerSheet = (recordKey: string, sheet: OpenSheet): (() => void) => {
  openSheets.set(recordKey, sheet);
  sheet.setIsLocked(savingKeys.has(recordKey));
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
    if (recordKey !== null) savingKeys.delete(recordKey);
    getOpenSheet(recordKey)?.setIsLocked(false);
  }
};
