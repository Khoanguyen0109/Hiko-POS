import { Component } from "react";
import type { ReactNode } from "react";
import LoadingState from "@/components/shared/LoadingState";
import { logger } from "@/utils/logger";
import { isServerReachable } from "./isServerReachable";
import { PageLoadError } from "./lazyPage";
import type { LazyPage } from "./lazyPage";
import { PageLoadFailure } from "./PageLoadFailure";
import { claimReload, releaseReload } from "./reloadGuard";
import { reloadPage } from "./reloadPage";

interface PageErrorBoundaryProps {
  page: LazyPage;
  /** Items, a table, a customer or a reward: all of it is lost on a reload. */
  hasOpenOrder: boolean;
  children: ReactNode;
}

interface PageErrorBoundaryState {
  /** In an object, because anything can be thrown, also `undefined`. */
  caught: { error: unknown } | null;
  /** Also while the server is asked whether a reload would work. */
  isReloading: boolean;
}

/**
 * Handles page code that did not load, usually because a deployment replaced the files that an
 * open tab still asks for. The first time it reloads the browser, unless that would remove a started
 * order or the connection is lost. Other errors go to the error boundary of the app.
 */
export class PageErrorBoundary extends Component<PageErrorBoundaryProps, PageErrorBoundaryState> {
  state: PageErrorBoundaryState = { caught: null, isReloading: false };

  private isOnScreen = false;

  static getDerivedStateFromError(error: unknown): Partial<PageErrorBoundaryState> {
    return { caught: { error } };
  }

  componentDidMount(): void {
    this.isOnScreen = true;
  }

  componentDidCatch(error: unknown): void {
    if (!(error instanceof PageLoadError)) return;
    const { hasOpenOrder, page } = this.props;
    // An error in the code itself, while it starts, also ends up here.
    logger.error(`The page ${page.name} did not load:`, error.cause);
    if (hasOpenOrder || !claimReload(page.name)) return;
    this.setState({ isReloading: true });
    void this.reloadIfReachable();
  }

  /** Forgets a failure, so that opening the page again fetches its code again. */
  componentWillUnmount(): void {
    this.isOnScreen = false;
    this.props.page.reset();
  }

  /** The user may leave the page or start an order while the server is asked. */
  private async reloadIfReachable(): Promise<void> {
    const isReachable = await isServerReachable();
    if (isReachable && this.isOnScreen && !this.props.hasOpenOrder) {
      reloadPage();
      return;
    }
    // Nothing was reloaded, so the one reload is still available.
    releaseReload(this.props.page.name);
    if (this.isOnScreen) this.setState({ isReloading: false });
  }

  retry = (): void => {
    this.props.page.reset();
    this.setState({ caught: null });
  };

  render(): ReactNode {
    const { caught, isReloading } = this.state;
    if (!caught) return this.props.children;
    if (!(caught.error instanceof PageLoadError)) throw caught.error;
    if (isReloading) return <LoadingState message="Loading page..." />;
    return <PageLoadFailure hasOpenOrder={this.props.hasOpenOrder} onRetry={this.retry} />;
  }
}
