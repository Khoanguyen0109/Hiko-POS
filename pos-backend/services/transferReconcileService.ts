export type TransferLeg = {
    id: string;
    number: string;
    itemCode: string;
    itemName: string;
    quantity: number;
    unit: string;
    sourceStoreId: string;
    sourceStoreName: string;
    destinationStoreId: string;
    destinationStoreName: string;
    date: string;
};

export type TransferPair = {
    export: TransferLeg;
    import: TransferLeg;
};

export type TransferReconcileResult = {
    matched: TransferPair[];
    notReceived: TransferLeg[];
    importWithoutExport: TransferLeg[];
    quantityDiffers: TransferPair[];
};

function timeOf(value: string): number {
    const parsed = new Date(value).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
}

function routeKey(leg: TransferLeg, includeQuantity: boolean): string {
    const code = leg.itemCode.trim().toUpperCase();
    const unit = leg.unit.trim().toLowerCase();
    const base = [code, leg.sourceStoreId, leg.destinationStoreId, unit].join("\u0000");
    if (!includeQuantity) return base;
    return `${base}\u0000${leg.quantity}`;
}

function byDate(left: TransferLeg, right: TransferLeg): number {
    return timeOf(left.date) - timeOf(right.date);
}

/**
 * Pair completed to-store exports with from-store imports.
 * Exact quantity pairs first (FIFO, import on or after export).
 * Leftovers with the same route but a different quantity become
 * quantity mismatches, one to one, closest dates first.
 */
export function pairTransfers(
    exports: TransferLeg[],
    imports: TransferLeg[]
): TransferReconcileResult {
    const exportPool = [...exports].sort(byDate);
    const importPool = [...imports].sort(byDate);
    const usedImportIds = new Set<string>();
    const matched: TransferPair[] = [];

    const importsByExactKey = new Map<string, TransferLeg[]>();
    for (const row of importPool) {
        const key = routeKey(row, true);
        const list = importsByExactKey.get(key);
        if (list) list.push(row);
        else importsByExactKey.set(key, [row]);
    }

    const openExports: TransferLeg[] = [];
    for (const exported of exportPool) {
        const candidates = importsByExactKey.get(routeKey(exported, true)) ?? [];
        const match = candidates.find((row) => {
            if (usedImportIds.has(row.id)) return false;
            return timeOf(row.date) >= timeOf(exported.date);
        });
        if (!match) {
            openExports.push(exported);
            continue;
        }
        usedImportIds.add(match.id);
        matched.push({ export: exported, import: match });
    }

    const openImports = importPool.filter((row) => !usedImportIds.has(row.id));
    const usedExportQty = new Set<string>();
    const usedImportQty = new Set<string>();
    const quantityDiffers: TransferPair[] = [];

    for (const exported of openExports) {
        let closest: TransferLeg | null = null;
        let closestDelta = Number.POSITIVE_INFINITY;
        const exportTime = timeOf(exported.date);

        for (const imported of openImports) {
            if (usedImportQty.has(imported.id)) continue;
            if (routeKey(exported, false) !== routeKey(imported, false)) continue;
            if (exported.quantity === imported.quantity) continue;
            const importTime = timeOf(imported.date);
            if (importTime < exportTime) continue;
            const delta = importTime - exportTime;
            if (delta < closestDelta) {
                closestDelta = delta;
                closest = imported;
            }
        }

        if (!closest) continue;
        usedExportQty.add(exported.id);
        usedImportQty.add(closest.id);
        quantityDiffers.push({ export: exported, import: closest });
    }

    return {
        matched,
        notReceived: openExports.filter((row) => !usedExportQty.has(row.id)),
        importWithoutExport: openImports.filter((row) => !usedImportQty.has(row.id)),
        quantityDiffers,
    };
}
