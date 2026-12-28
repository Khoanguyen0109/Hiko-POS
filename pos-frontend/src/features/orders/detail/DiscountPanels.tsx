import type { ReactElement } from "react";
import { MdCardGiftcard, MdLocalOffer } from "react-icons/md";
import { formatVND } from "@/shared/lib/money";
import type { AppliedPromotion, AppliedReward } from "@/types/order";
import { getAppliedRewardName, getRewardEmoji, getRewardTypeText } from "./orderDiscounts";
import { SummaryPanel } from "./SummaryPanel";

interface AppliedRewardPanelProps {
  reward: AppliedReward;
}

export const AppliedRewardPanel = ({ reward }: AppliedRewardPanelProps): ReactElement => (
  <SummaryPanel
    title="Applied Reward"
    icon={<MdCardGiftcard size={20} className="text-green-400" />}
    className="border-green-500/20"
  >
    <div className="p-4 bg-green-900/10 border border-green-500/20 rounded-lg">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">{getRewardEmoji(reward.type)}</span>
          <span className="text-content font-medium">{getAppliedRewardName(reward)}</span>
        </div>
        <span className="text-green-400 font-semibold">-{formatVND(reward.discountAmount || 0)}</span>
      </div>
      <p className="text-content-muted text-sm capitalize">{getRewardTypeText(reward.type)}</p>
    </div>
  </SummaryPanel>
);

interface AppliedPromotionsPanelProps {
  promotions: AppliedPromotion[];
}

export const AppliedPromotionsPanel = ({ promotions }: AppliedPromotionsPanelProps): ReactElement => (
  <SummaryPanel title="Applied Promotions" icon={<MdLocalOffer size={20} className="text-green-400" />}>
    <div className="space-y-3">
      {promotions.map((promotion, index) => (
        <div key={index} className="p-4 bg-green-900/10 border border-green-500/20 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-green-400 rounded-full"></div>
              <span className="text-content font-medium">{promotion.name}</span>
            </div>
            <span className="text-green-400 font-semibold">-{formatVND(promotion.discountAmount || 0)}</span>
          </div>
          <div className="flex items-center gap-4 text-sm text-content-muted">
            {promotion.code && (
              <span>
                Code: <span className="text-content">{promotion.code}</span>
              </span>
            )}
            <span>
              Type: <span className="text-content capitalize">{promotion.type?.replace("_", " ")}</span>
            </span>
          </div>
        </div>
      ))}
    </div>
  </SummaryPanel>
);
