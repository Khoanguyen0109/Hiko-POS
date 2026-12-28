import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { updateRewardProgram } from "../controllers/rewardProgramController.js";
import "../models/categoryModel.js";
import RewardProgram from "../models/rewardProgramModel.js";

describe("updating a reward program", () => {
  beforeEach(async () => {
    await RewardProgram.deleteMany({});
  });

  test("clears the optional fields", async () => {
    const { _id } = await RewardProgram.create({
      name: "Free bowl",
      description: "After ten",
      type: "free_dish",
      dishThreshold: 10,
      cycleLength: 20,
      maxFreeDishValue: 50000,
    });
    const next = jest.fn();
    const cleared = { description: "", cycleLength: null, maxFreeDishValue: null, eligibleCategories: [] };
    const response = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    await updateRewardProgram({ params: { id: String(_id) }, body: cleared }, response, next);

    expect(next).not.toHaveBeenCalled();
    expect(await RewardProgram.findById(_id).lean()).toMatchObject({ ...cleared, name: "Free bowl", dishThreshold: 10 });
  });
});
