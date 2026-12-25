import { lazy, useState } from "react";
import type { ComponentType, ReactElement } from "react";

interface PageModule {
  default: ComponentType;
}

export interface LazyPage {
  /** Identifies the page: routes that share one keep its state when the path changes. */
  name: string;
  /** Suspends until the code of the page is there. */
  Page: ComponentType;
  /** Fetches the code ahead of time. A failure is ignored, because opening the page tries again. */
  preload: () => Promise<void>;
}

export const lazyPage = (name: string, load: () => Promise<PageModule>): LazyPage => {
  let LoadedPage: ComponentType | undefined;

  const loadPage = async (): Promise<PageModule> => {
    const module = await load();
    LoadedPage = module.default;
    return module;
  };

  const SuspendingPage = lazy(loadPage);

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

  return { name, Page, preload };
};
