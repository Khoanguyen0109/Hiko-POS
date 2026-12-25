import { Suspense } from "react";
import type { ReactElement } from "react";
import LoadingState from "@/components/shared/LoadingState";
import type { LazyPage } from "./lazyPage";

interface PageSlotProps {
  page: LazyPage;
}

/**
 * A page that loads on demand. The key makes a new boundary for each page: the router navigates in
 * a transition, in which React would keep the previous page on screen instead of the loading state.
 */
export const PageSlot = ({ page: { name, Page } }: PageSlotProps): ReactElement => (
  <Suspense key={name} fallback={<LoadingState message="Loading page..." />}>
    <Page />
  </Suspense>
);
