import { describe, expect, it } from "@jest/globals";
import { pairTransfers, type TransferLeg } from "../services/transferReconcileService.js";

function leg(overrides: Partial<TransferLeg> & Pick<TransferLeg, "id" | "date" | "quantity">): TransferLeg {
    return {
        number: overrides.id,
        itemCode: "SUGAR",
        itemName: "Sugar",
        unit: "kg",
        sourceStoreId: "store-1",
        sourceStoreName: "Store 1",
        destinationStoreId: "store-2",
        destinationStoreName: "Store 2",
        ...overrides,
    };
}

describe("pairTransfers", () => {
    it("pairs an export with a later import of the same quantity", () => {
        const result = pairTransfers(
            [leg({ id: "exp-1", date: "2026-12-01T01:00:00.000Z", quantity: 4 })],
            [leg({ id: "imp-1", date: "2026-12-01T05:00:00.000Z", quantity: 4 })]
        );
        expect(result.matched).toHaveLength(1);
        expect(result.matched[0].export.id).toBe("exp-1");
        expect(result.matched[0].import.id).toBe("imp-1");
        expect(result.notReceived).toHaveLength(0);
        expect(result.importWithoutExport).toHaveLength(0);
        expect(result.quantityDiffers).toHaveLength(0);
    });

    it("leaves an export open when the other store has not imported it", () => {
        const result = pairTransfers(
            [leg({ id: "exp-1", date: "2026-12-01T01:00:00.000Z", quantity: 4 })],
            []
        );
        expect(result.notReceived.map((row) => row.id)).toEqual(["exp-1"]);
        expect(result.matched).toHaveLength(0);
    });

    it("flags an import that has no matching export", () => {
        const result = pairTransfers(
            [],
            [leg({ id: "imp-1", date: "2026-12-01T05:00:00.000Z", quantity: 4 })]
        );
        expect(result.importWithoutExport.map((row) => row.id)).toEqual(["imp-1"]);
    });

    it("reports a quantity mismatch after exact pairs are taken", () => {
        const result = pairTransfers(
            [
                leg({ id: "exp-exact", date: "2026-12-01T01:00:00.000Z", quantity: 4 }),
                leg({ id: "exp-diff", date: "2026-12-02T01:00:00.000Z", quantity: 5 }),
            ],
            [
                leg({ id: "imp-exact", date: "2026-12-01T02:00:00.000Z", quantity: 4 }),
                leg({ id: "imp-diff", date: "2026-12-02T03:00:00.000Z", quantity: 2 }),
            ]
        );
        expect(result.matched.map((pair) => pair.export.id)).toEqual(["exp-exact"]);
        expect(result.quantityDiffers).toHaveLength(1);
        expect(result.quantityDiffers[0].export.id).toBe("exp-diff");
        expect(result.quantityDiffers[0].import.id).toBe("imp-diff");
        expect(result.notReceived).toHaveLength(0);
        expect(result.importWithoutExport).toHaveLength(0);
    });

    it("does not pair an import that happened before the export", () => {
        const result = pairTransfers(
            [leg({ id: "exp-1", date: "2026-12-02T01:00:00.000Z", quantity: 4 })],
            [leg({ id: "imp-1", date: "2026-12-01T01:00:00.000Z", quantity: 4 })]
        );
        expect(result.matched).toHaveLength(0);
        expect(result.notReceived.map((row) => row.id)).toEqual(["exp-1"]);
        expect(result.importWithoutExport.map((row) => row.id)).toEqual(["imp-1"]);
    });

    it("pairs the earliest export with the earliest matching import", () => {
        const result = pairTransfers(
            [
                leg({ id: "exp-early", date: "2026-12-01T01:00:00.000Z", quantity: 4 }),
                leg({ id: "exp-late", date: "2026-12-03T01:00:00.000Z", quantity: 4 }),
            ],
            [
                leg({ id: "imp-early", date: "2026-12-01T06:00:00.000Z", quantity: 4 }),
                leg({ id: "imp-late", date: "2026-12-04T01:00:00.000Z", quantity: 4 }),
            ]
        );
        expect(result.matched.map((pair) => [pair.export.id, pair.import.id])).toEqual([
            ["exp-early", "imp-early"],
            ["exp-late", "imp-late"],
        ]);
    });
});
