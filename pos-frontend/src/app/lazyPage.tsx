import { lazy, useState } from "react";
import type { ComponentType, ReactElement } from "react";
import { releaseReload } from "./reloadGuard";

interface PageModule {
  default: ComponentType;
}

export interface LazyPage {
  /** Identifies the page: routes that share one keep its state when the path changes. */
  name: string;
  /** Suspends until the code of the page is there. Throws a `PageLoadError` if it does not come. */
  Page: ComponentType;
  /** Fetches the code ahead of time. A failure is ignored, because opening the page tries again. */
  preload: () => Promise<void>;
  /** Forgets a failure, so that the next render fetches the code again. */
  reset: () => void;
}

/**
 * The code of a page did not load. Any reason counts, because the messages differ per browser and
 * a missing file can even arrive as a page: Vercel answers unknown paths with index.html, which
 * the browser refuses as a script.
 */
export class PageLoadError extends Error {
  constructor(pageName: string, cause: unknown) {
    super(`The code of the page ${pageName} did not load`, { cause });
    this.name = "PageLoadError";
  }
}

export const lazyPage = (name: string, load: () => Promise<PageModule>): LazyPage => {
  let LoadedPage: ComponentType | undefined;

  const loadPage = async (): Promise<PageModule> => {
    try {
      const module = await load();
      LoadedPage = module.default;
      releaseReload(name);
      return module;
    } catch (error: unknown) {
      throw new PageLoadError(name, error);
    }
  };

  let SuspendingPage = lazy(loadPage);

  // `lazy` suspends once even when the code is there, which would flash the loading state. The
  // choice is made once per mount, since another component type would lose the state of the page.
  const Page = (): ReactElement => {
    const [Content] = useState<ComponentType>(() => LoadedPage ?? SuspendingPage);
    return <Content />;
  };

  const preload = async (): Promise<void> => {
    try {
      await loadPage();
    } catch {
      // Opening the page shows the failure.
    }
  };

  const reset = (): void => {
    SuspendingPage = lazy(loadPage);
  };

  return { name, Page, preload, reset };
};
