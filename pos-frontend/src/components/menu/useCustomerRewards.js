import { useSelector } from "react-redux";
import { skipToken } from "@reduxjs/toolkit/query/react";
import { useGetCustomerRewardsQuery } from "../../redux/api/endpoints";

const isSameReward = (reward, other) =>
  reward.rewardProgramId === other.rewardProgramId && reward.type === other.type;

/** The rewards of the customer of this order, and whether the applied one can still be used. */
export const useCustomerRewards = () => {
  const { customerId, appliedReward, isOrderPlaced } = useSelector((state) => state.rewards);
  // `data` would still hold the rewards of the previous customer while the new ones load.
  const { currentData, isFetching, isError } = useGetCustomerRewardsQuery(customerId ?? skipToken);
  const offeredRewards = currentData?.rewards ?? [];
  const isOffered = Boolean(appliedReward) && offeredRewards.some((reward) => isSameReward(reward, appliedReward));
  // While loading or after a failure it is unknown, and an order that was placed has used it.
  const isKnown = Boolean(currentData?.rewards) && !isFetching && !isError && !isOrderPlaced;

  return {
    progress: currentData?.progress ?? [],
    // The order still has the applied reward when it is not offered any more, or while the rewards load.
    rewards: appliedReward && !isOffered ? [appliedReward, ...offeredRewards] : offeredRewards,
    appliedReward,
    isApplied: (reward) => Boolean(appliedReward) && isSameReward(reward, appliedReward),
    isAppliedRewardGone: Boolean(appliedReward) && isKnown && !isOffered,
  };
};
