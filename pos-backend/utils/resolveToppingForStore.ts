export interface ToppingLike {
    price: number;
    cost?: number | null;
    isAvailable?: boolean;
}

export interface ToppingStoreLike {
    isAvailable?: boolean;
    price?: number | null;
    cost?: number | null;
    topping?: { toString(): string } | string;
}

export interface ResolvedToppingPrice {
    price: number;
    cost: number;
    isAvailable: boolean;
}

function overlayHasNumber(value: number | null | undefined): value is number {
    return typeof value === "number" && Number.isFinite(value);
}

export function isToppingVisibleAtStore(
    topping: ToppingLike,
    overlay?: ToppingStoreLike | null
): boolean {
    if (topping.isAvailable === false) return false;
    if (overlay && overlay.isAvailable === false) return false;
    return true;
}

export function resolveToppingUnitPrice(
    topping: ToppingLike,
    overlay?: ToppingStoreLike | null
): ResolvedToppingPrice {
    return {
        price: overlayHasNumber(overlay?.price) ? overlay.price : topping.price,
        cost: overlayHasNumber(overlay?.cost)
            ? overlay.cost
            : overlayHasNumber(topping.cost)
              ? topping.cost
              : 0,
        isAvailable: isToppingVisibleAtStore(topping, overlay),
    };
}

export function applyToppingStoreOverlay<T extends ToppingLike>(
    topping: T,
    overlay?: ToppingStoreLike | null
): T & ResolvedToppingPrice & { catalogPrice: number; catalogCost: number } {
    const resolved = resolveToppingUnitPrice(topping, overlay);
    return {
        ...topping,
        price: resolved.price,
        cost: resolved.cost,
        isAvailable: resolved.isAvailable,
        catalogPrice: topping.price,
        catalogCost: overlayHasNumber(topping.cost) ? topping.cost : 0,
    };
}

export function overlayByToppingId(
    overlays: Array<ToppingStoreLike & { topping?: { toString(): string } | string }>
): Map<string, ToppingStoreLike> {
    const map = new Map<string, ToppingStoreLike>();
    for (const overlay of overlays) {
        if (!overlay.topping) continue;
        const id = typeof overlay.topping === "string" ? overlay.topping : overlay.topping.toString();
        map.set(id, overlay);
    }
    return map;
}
