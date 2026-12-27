import { useEffect, useState } from "react";
import type { Order } from "@/types/order";
import type { AvailableReward } from "@/types/reward";
import { estimateRewardDiscount } from "./orderDiscounts";
import type { OrderData } from "./useOrderData";

interface OrderCustomer {
  assign: (customerId: string) => Promise<void>;
  /** Creates a customer with this phone number, and starts to assign it. Resolves to whether it was created. */
  create: (phone: string) => Promise<boolean>;
  remove: () => Promise<void>;
  isRewardListOpen: boolean;
  toggleRewardList: () => void;
  applyReward: (reward: AvailableReward) => Promise<void>;
  removeReward: () => Promise<void>;
}

/** The changes to the customer of an order and to the reward, which belongs to the customer. */
export const useOrderCustomer = (
  order: Order,
  {
    saveOrder,
    createCustomer,
    customerRewards,
    refetchRewards,
  }: Pick<OrderData, "saveOrder" | "createCustomer" | "customerRewards" | "refetchRewards">
): OrderCustomer => {
  const [isRewardListOpen, setIsRewardListOpen] = useState(false);
  const rewards = customerRewards?.rewards;
  const appliedProgram = order.appliedReward?.rewardProgram;

  // So that nobody overlooks a reward.
  useEffect(() => {
    if (rewards?.length && !appliedProgram) setIsRewardListOpen(true);
  }, [rewards, appliedProgram]);

  const assign = async (customer: string): Promise<void> => {
    await saveOrder({ customer }, { success: "Customer assigned!", failure: "Failed to assign customer" });
  };

  return {
    assign,
    create: async (phone) => {
      const customerId = await createCustomer(phone);
      if (customerId) void assign(customerId);
      return customerId !== null;
    },
    remove: async () => {
      await saveOrder(
        { customer: null, appliedReward: null },
        { success: "Customer removed!", failure: "Failed to remove customer" }
      );
    },
    isRewardListOpen,
    toggleRewardList: () => setIsRewardListOpen((isOpen) => !isOpen),
    applyReward: async (reward) => {
      setIsRewardListOpen(false);
      const appliedReward = {
        rewardProgram: reward.rewardProgramId,
        type: reward.type,
        discountAmount: estimateRewardDiscount(order, reward),
      };
      const isSaved = await saveOrder(
        { appliedReward },
        { success: "Reward applied!", failure: "Failed to apply reward" }
      );
      if (isSaved) refetchRewards();
    },
    removeReward: async () => {
      const isSaved = await saveOrder(
        { appliedReward: null },
        { success: "Reward removed!", failure: "Failed to remove reward" }
      );
      if (isSaved) refetchRewards();
    },
  };
};
