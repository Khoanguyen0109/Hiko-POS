import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import mongoose from "mongoose";
import Campaign from "../models/campaignModel.js";
import "../models/dishModel.js";
import { CampaignService } from "../services/campaignService.js";
import type { WheelSlot } from "../types/campaign.js";

const userId = String(new mongoose.Types.ObjectId());
const wheelSlots: WheelSlot[] = [
  { label: "10% Off", rewardType: "percentage_discount", discountPercent: 10, weight: 1, color: "#b9d77a" },
  { label: "Try Again", rewardType: "no_prize", weight: 3, color: "#5d6b63" },
];
const input = { name: "Spin", slug: "spin", wheelSlots, startDate: "2026-12-26", endDate: "2026-12-26" };

const DAY_START = "2026-12-25T17:00:00.000Z";
const DAY_END = "2026-12-26T16:59:59.999Z";

const savedDates = async () => {
  const saved = await Campaign.findOne({ slug: "spin" }).lean();
  return { start: saved?.startDate?.toISOString(), end: saved?.endDate?.toISOString() };
};

describe("the dates of a campaign", () => {
  beforeEach(async () => {
    await Campaign.deleteMany({});
  });

  test("can be one day, which lasts from midnight to midnight in Vietnam", async () => {
    const campaign = await CampaignService.createCampaign(input, userId);
    expect(await savedDates()).toEqual({ start: DAY_START, end: DAY_END });

    const isPlayableAt = (time: string) => CampaignService.isCampaignPlayable(campaign, new Date(time)).ok;
    expect([DAY_START, DAY_END].map(isPlayableAt)).toEqual([true, true]);
    expect(["2026-12-25T16:59:59.999Z", "2026-12-26T17:00:00.000Z"].map(isPlayableAt)).toEqual([false, false]);
  });

  test("stay the same when the same days are saved again", async () => {
    const { _id } = await CampaignService.createCampaign(input, userId);
    await CampaignService.updateCampaign(String(_id), input);
    expect(await savedDates()).toEqual({ start: DAY_START, end: DAY_END });
  });

  test("are removed by null or an empty value, one at a time", async () => {
    const { _id } = await CampaignService.createCampaign(input, userId);

    const updated = await CampaignService.updateCampaign(String(_id), { startDate: null });
    expect(updated?.startDate).toBeUndefined();
    expect(await savedDates()).toEqual({ start: undefined, end: DAY_END });

    await CampaignService.updateCampaign(String(_id), { name: "Winter spin", endDate: "" });
    const saved = await Campaign.findById(_id).lean();
    expect(saved).toMatchObject({ name: "Winter spin", slug: "spin" });
    expect(saved).not.toHaveProperty("startDate");
    expect(saved).not.toHaveProperty("endDate");
  });

  test("can end later without changing the start", async () => {
    const { _id } = await CampaignService.createCampaign(input, userId);
    await CampaignService.updateCampaign(String(_id), { endDate: "2026-12-31" });
    expect(await savedDates()).toEqual({ start: DAY_START, end: "2026-12-31T16:59:59.999Z" });
  });

  test("that are not sent do not undo a change made during the update", async () => {
    const { _id } = await CampaignService.createCampaign(input, userId);
    const earlier = await Campaign.findById(_id);
    const findById = jest.spyOn(Campaign, "findById").mockResolvedValueOnce(earlier);
    try {
      await Campaign.updateOne({ _id }, { $set: { startDate: new Date("2026-12-20T17:00:00.000Z") }, $unset: { endDate: 1 } });
      await CampaignService.updateCampaign(String(_id), { name: "Winter spin" });
    } finally {
      findById.mockRestore();
    }
    expect(await savedDates()).toEqual({ start: "2026-12-20T17:00:00.000Z", end: undefined });
  });

  test("are kept when they are not sent, and cannot end before they start", async () => {
    const { _id } = await CampaignService.createCampaign(input, userId);
    await CampaignService.updateCampaign(String(_id), { name: "Winter spin" });
    await expect(CampaignService.updateCampaign(String(_id), { endDate: "2026-12-25" })).rejects.toMatchObject({
      status: 400,
      message: "End date must be after start date",
    });
    expect(await savedDates()).toEqual({ start: DAY_START, end: DAY_END });
  });
});
