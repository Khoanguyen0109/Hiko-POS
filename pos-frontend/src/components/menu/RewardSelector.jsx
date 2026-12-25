import { useDispatch } from "react-redux";
import { applyReward, removeAppliedReward } from "../../redux/slices/rewardSlice";
import RewardCategoryCounts from "./RewardCategoryCounts";
import { useCustomerRewards } from "./useCustomerRewards";
import { REWARD_PROGRAM_TYPE } from "@/constants/campaign";

const RewardSelector = () => {
  const dispatch = useDispatch();
  const { rewards, progress, appliedReward, isApplied, isAppliedRewardGone } = useCustomerRewards();
  if (rewards.length === 0 && progress.length === 0) return null;

  return (
    <div className="px-3 py-2">
      <p className="text-content-muted text-[11px] uppercase tracking-wider font-semibold mb-2">
        Rewards
      </p>

      {progress.length > 0 && (
        <RewardCategoryCounts progress={progress} className="mb-2" />
      )}

      <div className="space-y-2">
        {rewards.map((reward, idx) => {
          const active = isApplied(reward);
          const isGone = active && isAppliedRewardGone;
          const icon = reward.type === REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT ? "🎫" : "🍜";

          return (
            <div
              key={`${reward.rewardProgramId}-${idx}`}
              className={`flex items-center gap-3 rounded-lg p-2.5 transition-colors ${
                isGone
                  ? "bg-red-500/15 border border-red-500/30"
                  : active
                    ? "bg-green-500/15 border border-green-500/30"
                    : "bg-surface-hover border border-transparent"
              }`}
            >
              <span className="text-lg shrink-0">{icon}</span>
              <div className="flex-1 min-w-0">
                <p
                  className={`text-sm font-medium truncate ${
                    active && !isGone ? "text-green-400" : "text-content"
                  }`}
                >
                  {reward.name}
                </p>
                {isGone && <p className="text-red-400 text-xs">No longer available</p>}
                {reward.description && (
                  <p className="text-content-muted text-xs truncate">
                    {reward.description}
                  </p>
                )}
              </div>
              {active ? (
                <button
                  onClick={() => dispatch(removeAppliedReward())}
                  className="text-red-400 text-xs font-semibold px-2 py-1 rounded hover:bg-red-500/15 transition-colors shrink-0"
                >
                  Remove
                </button>
              ) : (
                <button
                  onClick={() => dispatch(applyReward(reward))}
                  disabled={!!appliedReward}
                  className="text-green-400 text-xs font-semibold px-2 py-1 rounded hover:bg-green-500/15 transition-colors disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                >
                  Use
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default RewardSelector;
