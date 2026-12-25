import type { ReactElement } from "react";
import { MdErrorOutline } from "react-icons/md";
import { Button } from "@/shared/ui/Button";
import { reloadPage } from "./reloadPage";

interface PageLoadFailureProps {
  /** An order in the cart is only in memory, so a reload removes it. */
  hasOpenOrder: boolean;
  onRetry: () => void;
}

export const PageLoadFailure = ({ hasOpenOrder, onRetry }: PageLoadFailureProps): ReactElement => (
  <div role="alert" className="mx-auto max-w-md px-4 py-12 text-center">
    <MdErrorOutline className="mx-auto mb-4 text-5xl text-red-500" />
    <h2 className="mb-2 text-lg font-bold text-content">This page could not be loaded</h2>
    <p className="mb-6 text-sm text-content-muted">
      The app was updated, or the connection was lost.{" "}
      {hasOpenOrder
        ? "Reloading removes the items in the cart, so go back to the menu and place that order first."
        : "Try again, or reload to get the latest version."}
    </p>
    <div className="flex justify-center gap-3">
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
      <Button onClick={reloadPage}>Reload page</Button>
    </div>
  </div>
);
