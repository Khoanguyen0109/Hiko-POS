import type { ReactElement } from "react";
import { MdCardGiftcard, MdClose } from "react-icons/md";
import { REWARD_PROGRAM_TYPE } from "@/constants/campaign";
import { formatVND } from "@/shared/lib/money";
import type { AppliedReward } from "@/types/order";
import type { AvailableReward } from "@/types/reward";
import { ChoiceList } from "./ChoiceList";
import { getAppliedRewardName, getRewardEmoji } from "./orderDiscounts";

interface RewardChoiceProps {
  reward: AvailableReward;
  onSelect: () => void;
}

const RewardChoice = ({ reward, onSelect }: RewardChoiceProps): ReactElement => (
  <div
    onClick={onSelect}
    className="p-3 bg-surface border border-green-500/30 rounded-md hover:border-green-400 hover:bg-green-900/10 cursor-pointer transition-all group"
  >
    <div className="flex items-center justify-between">
      <div className="flex items-center space-x-2 flex-1 min-w-0">
        <span className="text-lg flex-shrink-0">{getRewardEmoji(reward.type)}</span>
        <div className="flex-1 min-w-0">
          <div className="text-content text-sm font-medium truncate">{reward.name}</div>
          <div className="text-xs text-[#ccc]">
            {reward.type === REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT
              ? `${reward.discountPercent}% off order`
              : "1 free dish (cheapest)"}
          </div>
        </div>
      </div>
      <span className="text-xs font-medium text-green-400 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 ml-2">
        Tap to apply
      </span>
    </div>
  </div>
);

interface RewardPickerProps {
  appliedReward: AppliedReward | null | undefined;
  rewards: AvailableReward[];
  isLoading: boolean;
  isOpen: boolean;
  disabled: boolean;
  onToggle: () => void;
  onApply: (reward: AvailableReward) => void;
  onRemove: () => void;
}

/** The reward of the customer of the order. The list stands out when there are some. */
export const RewardPicker = ({
  appliedReward,
  rewards,
  isLoading,
  isOpen,
  disabled,
  onToggle,
  onApply,
  onRemove,
}: RewardPickerProps): ReactElement => {
  const isApplied = Boolean(appliedReward?.rewardProgram);
  const hasRewards = rewards.length > 0;
  const emptyMessage = hasRewards ? null : "No rewards available";

  return (
    <div className="flex flex-col gap-2">
      <label className="text-content-muted text-xs font-medium flex items-center gap-2">
        Apply Reward
        {!isApplied && hasRewards && (
          <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-green-500 text-white animate-pulse">
            {rewards.length} available
          </span>
        )}
      </label>

      {appliedReward && isApplied ? (
        <div className="flex items-center justify-between p-3 rounded-lg bg-green-900/20 border border-green-500/30">
          <div className="flex items-center space-x-2 flex-1 min-w-0">
            <span className="text-lg flex-shrink-0">{getRewardEmoji(appliedReward.type)}</span>
            <div className="flex-1 min-w-0">
              <div className="text-content text-sm font-medium truncate">{getAppliedRewardName(appliedReward)}</div>
              <div className="text-xs text-green-400">-{formatVND(appliedReward.discountAmount || 0)}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onRemove}
            disabled={disabled}
            className="text-red-400 hover:text-red-300 transition-colors ml-2 flex-shrink-0"
            title="Remove reward"
          >
            <MdClose size={18} />
          </button>
        </div>
      ) : (
        <div
          className={`bg-surface-input rounded-lg border transition-colors ${
            hasRewards ? "border-green-500/50 shadow-[0_0_12px_rgba(74,222,128,0.1)]" : "border-line"
          }`}
        >
          <ChoiceList
            icon={<MdCardGiftcard size={18} className={hasRewards ? "text-green-400" : "text-content-subtle"} />}
            title={isLoading ? "Loading…" : `Available Rewards (${rewards.length})`}
            isOpen={isOpen}
            onToggle={onToggle}
            disabled={disabled}
            message={isLoading ? "Loading…" : emptyMessage}
          >
            {rewards.map((reward, index) => (
              <RewardChoice key={`${reward.rewardProgramId}-${index}`} reward={reward} onSelect={() => onApply(reward)} />
            ))}
          </ChoiceList>
        </div>
      )}
    </div>
  );
};
