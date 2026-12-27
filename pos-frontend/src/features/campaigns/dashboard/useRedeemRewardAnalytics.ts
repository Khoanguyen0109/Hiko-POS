import { useMemo, useState } from "react";
import { skipToken } from "@reduxjs/toolkit/query/react";
import {
  useClearCampaignParticipationMutation,
  useGetCampaignDashboardAnalyticsQuery,
  useGetCampaignsQuery,
} from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useConfirm } from "@/shared/hooks/useConfirm";
import { useNotify } from "@/shared/hooks/useNotify";
import { downloadTsv } from "@/utils/downloadTsv";
import { getDateRangeByPeriod, getVietnamToday } from "@/shared/lib/date";
import type { Campaign } from "@/types/campaign";
import type { CampaignDashboardAnalytics, CampaignParticipantRow } from "@/types/campaign";
import { getRewardStatusKey, REWARD_STATUS, formatTimestamp } from "./rewardStatus";

export interface RedeemRewardFilter {
  dateFilter: string;
  customDateRange: { startDate: string; endDate: string };
}

interface QueryResult<Data> {
  data?: Data;
  isLoading: boolean;
}

export interface RedeemRewardAnalytics {
  campaigns: Campaign[];
  campaignsLoading: boolean;
  selectedCampaignId: string;
  setSelectedCampaignId: (id: string) => void;
  dashboardAnalytics: CampaignDashboardAnalytics | undefined;
  isLoading: boolean;
  clearingId: string;
  handleClearParticipation: (participant: CampaignParticipantRow) => Promise<void>;
  handleExportUsedPhones: (participants: CampaignParticipantRow[], campaignLabel: string | undefined) => void;
}

/** The params of the campaign analytics request, or `skipToken` until a date range is known. */
const analyticsParamsFor = (
  { dateFilter, customDateRange }: RedeemRewardFilter,
  selectedCampaignId: string
): { startDate: string; endDate: string; campaignId?: string } | typeof skipToken => {
  const today = getVietnamToday();
  let startDate: string | undefined;
  let endDate: string | undefined;

  switch (dateFilter) {
    case "today":
      startDate = today;
      endDate = today;
      break;
    case "week":
      startDate = getDateRangeByPeriod("thisWeek").start;
      endDate = today;
      break;
    case "month":
      startDate = getDateRangeByPeriod("thisMonth").start;
      endDate = today;
      break;
    case "custom":
      if (customDateRange.startDate && customDateRange.endDate) {
        startDate = customDateRange.startDate;
        endDate = customDateRange.endDate;
      }
      break;
    default:
      startDate = today;
      endDate = today;
  }

  if (!startDate || !endDate) return skipToken;
  return { startDate, endDate, campaignId: selectedCampaignId || undefined };
};

/** The requests and actions of the "Redeem Reward" dashboard tab. */
export const useRedeemRewardAnalytics = (filter: RedeemRewardFilter): RedeemRewardAnalytics => {
  const notify = useNotify();
  const confirm = useConfirm();
  const [selectedCampaignId, setSelectedCampaignId] = useState("");
  const [clearingId, setClearingId] = useState("");

  const { data: campaignsResult, isLoading: campaignsLoading } = useGetCampaignsQuery(undefined) as QueryResult<unknown>;
  const campaigns = unwrapList(campaignsResult) as Campaign[];

  const analyticsParams = useMemo(
    () => analyticsParamsFor(filter, selectedCampaignId),
    [filter.dateFilter, filter.customDateRange, selectedCampaignId] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const { data: dashboardAnalytics, isLoading } = useGetCampaignDashboardAnalyticsQuery(analyticsParams) as QueryResult<CampaignDashboardAnalytics>;
  const [clearCampaignParticipation] = useClearCampaignParticipationMutation();

  const handleClearParticipation = async (participant: CampaignParticipantRow): Promise<void> => {
    const message = participant.hasActiveVoucher
      ? `Clear ${participant.phone} for "${participant.campaignName}"? They can spin again. Any active voucher will be expired.`
      : `Clear ${participant.phone} for "${participant.campaignName}"? They can spin again.`;

    const confirmed = await confirm({ title: "Clear phone", message, confirmText: "Clear", tone: "danger" });
    if (!confirmed) return;

    setClearingId(participant.participationId);
    try {
      await clearCampaignParticipation(participant.participationId).unwrap();
      notify.success("Phone cleared successfully");
    } catch (error: unknown) {
      notify.error(error, "Failed to clear phone");
    } finally {
      setClearingId("");
    }
  };

  const handleExportUsedPhones = (participants: CampaignParticipantRow[], campaignLabel: string | undefined): void => {
    if (participants.length === 0) {
      notify.info("No used phones to export");
      return;
    }

    const headers = [
      "Phone",
      "Campaign",
      "Reward",
      "Redeemed",
      "Reward status",
      "Plays",
      "Max plays",
      "Last played",
      "Redeemed at",
    ];
    const rows = participants.map((participant) => {
      const statusKey = getRewardStatusKey(participant);
      return [
        participant.phone,
        participant.campaignName,
        participant.rewardLabel ?? "",
        statusKey === "redeemed" ? "Yes" : statusKey === "unknown" ? "" : "No",
        REWARD_STATUS[statusKey].label,
        participant.playCount,
        participant.maxPlaysPerPhone,
        formatTimestamp(participant.lastPlayedAt),
        statusKey === "redeemed" ? formatTimestamp(participant.redeemedAt) : "",
      ];
    });

    const safeLabel = (campaignLabel ?? "all-campaigns")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    downloadTsv(`used-phones-${safeLabel}.tsv`, headers, rows);
    notify.success(`Exported ${participants.length} used phones`);
  };

  return {
    campaigns,
    campaignsLoading,
    selectedCampaignId,
    setSelectedCampaignId,
    dashboardAnalytics,
    isLoading,
    clearingId,
    handleClearParticipation,
    handleExportUsedPhones,
  };
};
