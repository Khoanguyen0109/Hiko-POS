import { useEffect } from "react";
import { FREQUENT_PAGES } from "./routes";

/** Leaves the network to the first page and its data. */
const PRELOAD_DELAY_MS = 1500;

/** Fetches the pages that staff open all day, so that they appear at once. */
export const usePagePreload = (isEnabled: boolean): void => {
  useEffect(() => {
    if (!isEnabled) return undefined;
    const timer = setTimeout(() => {
      FREQUENT_PAGES.forEach((page) => void page.preload());
    }, PRELOAD_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isEnabled]);
};
