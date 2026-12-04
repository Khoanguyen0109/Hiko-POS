import { describe, expect, test } from "@jest/globals";
import {
    applyToppingStoreOverlay,
    isToppingVisibleAtStore,
    resolveToppingUnitPrice,
} from "../utils/resolveToppingForStore.js";

describe("resolveToppingForStore", () => {
    const catalog = { price: 10000, cost: 3000, isAvailable: true };

    test("inherits catalog price when the store has no overlay", () => {
        expect(resolveToppingUnitPrice(catalog, null)).toEqual({
            price: 10000,
            cost: 3000,
            isAvailable: true,
        });
        expect(isToppingVisibleAtStore(catalog, null)).toBe(true);
    });

    test("uses the store price and hides a topping disabled at that store", () => {
        const overlay = { isAvailable: false, price: 15000, cost: 4000 };
        expect(isToppingVisibleAtStore(catalog, overlay)).toBe(false);
        const resolved = applyToppingStoreOverlay(catalog, overlay);
        expect(resolved.price).toBe(15000);
        expect(resolved.cost).toBe(4000);
        expect(resolved.catalogPrice).toBe(10000);
        expect(resolved.isAvailable).toBe(false);
    });

    test("hides a topping disabled on the catalog", () => {
        expect(isToppingVisibleAtStore({ ...catalog, isAvailable: false }, { isAvailable: true })).toBe(false);
    });
});
