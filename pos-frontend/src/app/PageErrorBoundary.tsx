import { Component } from "react";
import type { ReactNode } from "react";
import LoadingState from "@/components/shared/LoadingState";
import { PageLoadError } from "./lazyPage";
import type { LazyPage } from "./lazyPage";
import { PageLoadFailure } from "./PageLoadFailure";
import { claimReload } from "./reloadGuard";
import { reloadPage } from "./reloadPage";

interface PageErrorBoundaryProps {
  page: LazyPage;
  hasOpenOrder: boolean;
  children: ReactNode;
}

interface PageErrorBoundaryState {
  /** In an object, because anything can be thrown, also `undefined`. */
  caught: { error: unknown } | null;
  isReloading: boolean;
}

/**
 * Handles page code that did not load, usually because a deployment replaced the files that an
 * open tab still asks for. The first time it reloads the browser, unless that would remove an
 * order from the cart. Other errors go to the error boundary of the app.
 */
export class PageErrorBoundary extends Component<PageErrorBoundaryProps, PageErrorBoundaryState> {
  state: PageErrorBoundaryState = { caught: null, isReloading: false };

  static getDerivedStateFromError(error: unknown): Partial<PageErrorBoundaryState> {
    return { caught: { error } };
  }

  componentDidCatch(error: unknown): void {
    const { hasOpenOrder, page } = this.props;
    if (!(error instanceof PageLoadError) || hasOpenOrder || !claimReload(page.name)) return;
    this.setState({ isReloading: true });
    reloadPage();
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
