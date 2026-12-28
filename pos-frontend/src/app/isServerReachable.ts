const CHECK_TIMEOUT_MS = 5000;

/** Whether a reload would get the app again. Asks the server, because `onLine` only knows about the network. */
export const isServerReachable = async (): Promise<boolean> => {
  if (!navigator.onLine) return false;
  try {
    const response = await fetch("/", {
      method: "HEAD",
      cache: "no-store",
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    });
    return response.ok;
  } catch {
    return false;
  }
};
