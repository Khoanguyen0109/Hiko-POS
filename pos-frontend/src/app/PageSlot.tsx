import { Suspense } from "react";
import type { ReactElement } from "react";
import LoadingState from "@/components/shared/LoadingState";
import { useAppSelector } from "@/redux/hooks";
import type { LazyPage } from "./lazyPage";
import { PageErrorBoundary } from "./PageErrorBoundary";

interface PageSlotProps {
  page: LazyPage;
}

/**
 * A page that loads on demand. The key makes new boundaries for each page: the router navigates in
 * a transition, in which React would keep the previous page on screen instead of the loading state.
 */
export const PageSlot = ({ page }: PageSlotProps): ReactElement => {
  const hasOpenOrder = useAppSelector(
    ({ cart, customer, rewards }) =>
      cart.items.length > 0 || Boolean(customer.table || customer.customerName || rewards.customerId)
  );

  return (
    <PageErrorBoundary key={page.name} page={page} hasOpenOrder={hasOpenOrder}>
      <Suspense fallback={<LoadingState message="Loading page..." />}>
        <page.Page />
      </Suspense>
    </PageErrorBoundary>
  );
};
