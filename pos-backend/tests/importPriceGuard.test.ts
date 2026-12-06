import { describe, expect, it } from "@jest/globals";
import { importPriceBlockReason } from "../utils/importPriceGuard.js";

describe("importPriceBlockReason", () => {
    it("blocks a price that is double the last purchase cost", () => {
        const reason = importPriceBlockReason(20, {
            lastPurchaseCost: 10,
            averageCost: 12,
        });
        expect(reason).toContain("last purchase cost");
        expect(reason).toContain("10");
    });

    it("blocks a price that is double the average cost when last purchase is higher", () => {
        const reason = importPriceBlockReason(20, {
            lastPurchaseCost: 100,
            averageCost: 10,
        });
        expect(reason).toContain("average cost");
    });

    it("allows a price under both caps", () => {
        expect(importPriceBlockReason(19, {
            lastPurchaseCost: 10,
            averageCost: 10,
        })).toBeNull();
    });

    it("does not block when both baselines are zero", () => {
        expect(importPriceBlockReason(500, {
            lastPurchaseCost: 0,
            averageCost: 0,
        })).toBeNull();
    });

    it("ignores a zero baseline and checks the other", () => {
        expect(importPriceBlockReason(20, {
            lastPurchaseCost: 0,
            averageCost: 10,
        })).toContain("average cost");
        expect(importPriceBlockReason(15, {
            lastPurchaseCost: 0,
            averageCost: 0,
        })).toBeNull();
    });
});
