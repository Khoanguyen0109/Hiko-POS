export type ImportPriceBaselines = {
    lastPurchaseCost?: number | null;
    averageCost?: number | null;
};

/**
 * Block a client-supplied unit cost that is at least double the last
 * purchase cost or the average cost. Returns null when there is no
 * positive baseline, or when the price stays under both caps.
 */
export function importPriceBlockReason(
    unitCost: number,
    baselines: ImportPriceBaselines
): string | null {
    const checks: { label: string; value: number }[] = [];
    const last = Number(baselines.lastPurchaseCost ?? 0);
    const average = Number(baselines.averageCost ?? 0);

    if (last > 0) checks.push({ label: "last purchase cost", value: last });
    if (average > 0) checks.push({ label: "average cost", value: average });
    if (checks.length === 0) return null;

    for (const check of checks) {
        if (unitCost >= check.value * 2) {
            return `Unit cost ${unitCost} is at least double the ${check.label} (${check.value})`;
        }
    }

    return null;
}
