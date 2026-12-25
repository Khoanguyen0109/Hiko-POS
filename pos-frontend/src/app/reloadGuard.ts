const keyOf = (pageName: string): string => `hiko.reloadedFor.${pageName}`;

/**
 * True if the browser may reload because the code of this page is missing. That happens once,
 * until the code has loaded, so a page that stays broken cannot cause a loop. Without a working
 * session storage nothing would stop the loop, so the answer is no.
 */
export const claimReload = (pageName: string): boolean => {
  try {
    if (sessionStorage.getItem(keyOf(pageName)) !== null) return false;
    sessionStorage.setItem(keyOf(pageName), "1");
    return true;
  } catch {
    return false;
  }
};

/** Allows a reload again, for the next deployment. */
export const releaseReload = (pageName: string): void => {
  try {
    sessionStorage.removeItem(keyOf(pageName));
  } catch {
    // Then `claimReload` never allows a reload either.
  }
};
