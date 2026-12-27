import { useEffect } from "react";
import { skipToken } from "@reduxjs/toolkit/query/react";
import {
  useAddCustomerMutation,
  useDeleteOrderMutation,
  useGetCustomerRewardsQuery,
  useGetOrderByIdQuery,
  useGetPromotionsQuery,
  useUpdateOrderItemsMutation,
  useUpdateOrderMutation,
} from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useNotify } from "@/shared/hooks/useNotify";
import type { AppliedPromotion, Order, OrderItem } from "@/types/order";
import type { Promotion } from "@/types/promotion";
import type { CustomerRewards, RewardProgramType } from "@/types/reward";
import type { OrderChanges } from "./orderChanges";

/** What a save can change, apart from the lines. Null removes. */
export interface OrderUpdate extends OrderChanges {
  appliedPromotions?: (Promotion | AppliedPromotion)[];
  appliedReward?: { rewardProgram: string; type: RewardProgramType; discountAmount: number } | null;
  /** Id of the customer. */
  customer?: string | null;
}

interface SaveMessages {
  success: string;
  /** For an error without a text of its own. */
  failure?: string;
}

/** Saves, tells the user how it went, and resolves to whether it worked. */
export type SaveOrder = (update: OrderUpdate, messages: SaveMessages) => Promise<boolean>;

interface QueryResult<Data> {
  data?: Data;
  /** Unlike `data`, never that of another record. */
  currentData?: Data;
  isLoading: boolean;
  isFetching: boolean;
  error?: unknown;
  refetch: () => unknown;
}

export interface OrderData {
  order: Order | null | undefined;
  isLoading: boolean;
  error: unknown;
  promotions: Promotion[];
  isLoadingPromotions: boolean;
  /** Undefined while they load, and without a customer. */
  customerRewards: CustomerRewards | undefined;
  isLoadingRewards: boolean;
  refetchRewards: () => void;
  /** While any change of the order is saved. */
  isSaving: boolean;
  saveOrder: SaveOrder;
  saveItems: (items: OrderItem[]) => Promise<boolean>;
  deleteOrder: () => Promise<boolean>;
  /** Resolves to the id of the new customer, or to null after a failure. */
  createCustomer: (phone: string) => Promise<string | null>;
}

/** The requests of the order page. */
export const useOrderData = (orderId: string | undefined): OrderData => {
  const notify = useNotify();
  const orderQuery = useGetOrderByIdQuery(orderId ?? skipToken) as QueryResult<Order | null>;
  const promotionsQuery = useGetPromotionsQuery({ isActive: true, limit: 50 }) as QueryResult<unknown>;
  const { data: order, error } = orderQuery;
  const customerId = order?.customer?._id;
  const rewardsQuery = useGetCustomerRewardsQuery(customerId ?? skipToken) as QueryResult<CustomerRewards>;

  const [updateOrder, { isLoading: isUpdating }] = useUpdateOrderMutation();
  const [updateOrderItems, { isLoading: isUpdatingItems }] = useUpdateOrderItemsMutation();
  const [deleteOrder, { isLoading: isDeleting }] = useDeleteOrderMutation();
  const [addCustomer] = useAddCustomerMutation();

  useEffect(() => {
    if (error) notify.error(error);
  }, [error, notify]);

  const report = async (request: Promise<unknown>, { success, failure }: SaveMessages): Promise<boolean> => {
    try {
      await request;
      notify.success(success);
      return true;
    } catch (requestError: unknown) {
      notify.error(requestError, failure);
      return false;
    }
  };

  return {
    order,
    isLoading: orderQuery.isLoading,
    error,
    promotions: unwrapList(promotionsQuery.data) as Promotion[],
    isLoadingPromotions: promotionsQuery.isLoading,
    customerRewards: rewardsQuery.currentData,
    isLoadingRewards: rewardsQuery.isFetching && !rewardsQuery.currentData,
    refetchRewards: () => {
      if (customerId) rewardsQuery.refetch();
    },
    isSaving: isUpdating || isUpdatingItems || isDeleting,
    saveOrder: (update, messages) => report(updateOrder({ orderId, ...update }).unwrap(), messages),
    saveItems: (items) =>
      report(updateOrderItems({ orderId, items }).unwrap(), {
        success: "Order updated successfully!",
        failure: "Failed to update order",
      }),
    deleteOrder: () =>
      report(deleteOrder(orderId).unwrap(), {
        success: "Order deleted successfully!",
        failure: "Failed to delete order",
      }),
    createCustomer: async (phone) => {
      try {
        const customer = (await addCustomer({ phone }).unwrap()) as { _id: string };
        return customer._id;
      } catch (requestError: unknown) {
        notify.error(requestError, "Failed to create customer");
        return null;
      }
    },
  };
};
