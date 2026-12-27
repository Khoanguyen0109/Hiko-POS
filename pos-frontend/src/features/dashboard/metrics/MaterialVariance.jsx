import { Fragment, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { MdWarning, MdTrendingUp, MdTrendingDown, MdInventory, MdReceipt, MdStore, MdKeyboardArrowDown } from "react-icons/md";
import { useGetStorageVarianceQuery } from "@/redux/api/endpoints";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import LoadingState from "@/components/shared/LoadingState";
import StoreSummariesTable from "./StoreSummariesTable";
import VarianceMovements from "./VarianceMovements";
import { getDateRangeByPeriod, getVietnamToday } from "@/shared/lib/date";
import { formatVND } from "@/shared/lib/money";

const formatQty = (qty) => Number(Number(qty || 0).toFixed(3));

const formatPct = (pct) => {
    if (pct === null || pct === undefined) return "—";
    return `${(pct * 100).toFixed(1)}%`;
};

const varianceClass = (value) => {
    if (value > 0) return "text-red-400";
    if (value < 0) return "text-amber-400";
    return "text-content";
};

const MaterialVariance = ({ dateFilter, customDateRange }) => {
    const { isAdmin: isOrgAdmin } = useAuthRole();
    const [storeFilter, setStoreFilter] = useState("");
    const [openRows, setOpenRows] = useState(() => new Set());
    const params = useMemo(() => {
        const next = isOrgAdmin ? { scope: "all" } : {};
        const today = getVietnamToday();

        if (dateFilter === "custom" && customDateRange.startDate && customDateRange.endDate) {
            next.startDate = customDateRange.startDate;
            next.endDate = customDateRange.endDate;
        } else if (dateFilter && dateFilter !== "custom") {
            switch (dateFilter) {
                case "today":
                    next.startDate = today;
                    next.endDate = today;
                    break;
                case "week": {
                    const { start } = getDateRangeByPeriod("thisWeek");
                    next.startDate = start;
                    next.endDate = today;
                    break;
                }
                case "month": {
                    const { start } = getDateRangeByPeriod("thisMonth");
                    next.startDate = start;
                    next.endDate = today;
                    break;
                }
                default:
                    break;
            }
        }

        return next;
    }, [dateFilter, customDateRange, isOrgAdmin]);

    const { data: variance, isLoading: loading, error } = useGetStorageVarianceQuery(params);
    const summary = variance?.summary;
    const items = useMemo(() => variance?.items || [], [variance]);
    const storeSummaries = useMemo(() => variance?.storeSummaries || [], [variance]);
    const stores = variance?.stores;
    const coverage = variance?.coverage;
    const scope = variance?.scope;

    const storeOptions = useMemo(() => {
        if (stores?.length) {
            return stores.map((store) => ({
                id: String(store._id || store.id),
                name: store.name,
                code: store.code,
            }));
        }
        return (storeSummaries || []).map((row) => ({
            id: String(row.store?.id || row.store?._id),
            name: row.store?.name,
            code: row.store?.code,
        }));
    }, [stores, storeSummaries]);

    const filteredItems = useMemo(
        () => (storeFilter ? items.filter((item) => item.storeId === storeFilter) : items),
        [items, storeFilter]
    );
    const filteredMissing = useMemo(
        () => (coverage?.missingRecipes || []).filter((row) => !storeFilter || row.storeId === storeFilter),
        [coverage, storeFilter]
    );
    const filteredMismatches = useMemo(
        () => (coverage?.unitMismatches || []).filter((row) => !storeFilter || row.storeId === storeFilter),
        [coverage, storeFilter]
    );
    const filteredStoreSummaries = useMemo(
        () => (storeFilter
            ? storeSummaries.filter((row) => String(row.store?.id) === storeFilter)
            : storeSummaries),
        [storeSummaries, storeFilter]
    );

    const displayScope = storeFilter ? "single" : scope;
    const storeSummary = filteredStoreSummaries[0]?.summary;
    const displaySummary = storeFilter
        ? {
            theoreticalCost: storeSummary?.theoreticalCost || 0,
            actualCost: storeSummary?.actualCost || 0,
            varianceCost: storeSummary?.varianceCost || 0,
            completedOrderCount: storeSummary?.completedOrderCount || 0,
        }
        : summary;

    const hasCoverage = filteredMissing.length > 0 || filteredMismatches.length > 0;
    const selectedStoreName = storeOptions.find((store) => store.id === storeFilter)?.name;
    const columnCount = displayScope === "all" ? 8 : 7;

    const toggleRow = (key) => {
        setOpenRows((current) => {
            const next = new Set(current);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
    };

    const storeFilterBar = (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-content-muted">
                {storeFilter
                    ? `${selectedStoreName || "Store"} · theoretical usage vs production exports`
                    : "All stores · theoretical usage vs production exports"}
            </p>
            {storeOptions.length > 0 && (
                <label className="flex items-center gap-2 text-sm text-content-muted">
                    <MdStore size={18} className="flex-shrink-0" />
                    <span>Store</span>
                    <select
                        value={storeFilter}
                        onChange={(event) => setStoreFilter(event.target.value)}
                        className="rounded-lg border border-line bg-surface-input px-3 py-2 text-sm text-content focus:border-brand focus:outline-none"
                    >
                        <option value="">All stores</option>
                        {storeOptions.map((store) => (
                            <option key={store.id} value={store.id}>
                                {store.name}{store.code ? ` (${store.code})` : ""}
                            </option>
                        ))}
                    </select>
                </label>
            )}
        </div>
    );

    if (loading && !summary) {
        return (
            <div className="container mx-auto px-4 md:px-6">
                {storeFilterBar}
                <LoadingState message="Loading material variance..." />
            </div>
        );
    }

    if (error) {
        return (
            <div className="container mx-auto px-4 md:px-6 space-y-4">
                {storeFilterBar}
                <div className="text-center py-12">
                    <MdWarning className="mx-auto text-6xl text-red-500 mb-4" />
                    <p className="text-red-400 text-lg mb-2">Error loading variance</p>
                    <p className="text-content-muted text-sm">{error?.data || "Failed to load variance"}</p>
                </div>
            </div>
        );
    }

    if ((!displaySummary || filteredItems.length === 0) && !hasCoverage) {
        return (
            <div className="container mx-auto px-4 md:px-6 space-y-4">
                {storeFilterBar}
                <div className="text-center py-12">
                    <MdInventory className="mx-auto text-6xl text-content-muted mb-4" />
                    <p className="text-content-muted text-lg">No order or production export data for this period.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="container mx-auto px-4 md:px-6">
            <div className="space-y-4 sm:space-y-6 lg:space-y-8">
                {storeFilterBar}

                {hasCoverage && (
                    <div className="bg-amber-500/10 border border-amber-500/40 rounded-lg p-4">
                        <div className="flex items-start gap-3">
                            <MdWarning className="text-amber-400 mt-0.5 flex-shrink-0" size={22} />
                            <div className="space-y-2">
                                <p className="text-amber-200 font-medium">
                                    Coverage gaps — variance may be understated
                                </p>
                                {filteredMissing.length > 0 && (
                                    <ul className="text-sm text-content space-y-1">
                                        {filteredMissing.map((row) => (
                                            <li key={`${row.type}-${row.storeId}-${row.id}`}>
                                                {row.portions} {row.type} portions sold with no recipe: {row.name}
                                                {displayScope === "all" ? ` (${row.storeName})` : ""}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                                {filteredMismatches.length > 0 && (
                                    <ul className="text-sm text-content space-y-1">
                                        {filteredMismatches.map((row) => (
                                            <li key={`${row.storeId}-${row.storageItemId}-${row.fromUnit}`}>
                                                Cannot convert {row.name} {row.fromUnit}
                                                {row.toUnit ? ` → ${row.toUnit}` : ""} ({row.portions} portions)
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
                    <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
                        <div className="flex items-center justify-between mb-3">
                            <MdTrendingUp className="text-xl text-green-500" />
                            <span className="text-content-muted text-xs">Theoretical</span>
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold text-content">
                            {formatVND(displaySummary?.theoreticalCost || 0)}
                        </h3>
                        <p className="text-content-muted text-xs sm:text-sm">Recipe usage from completed orders</p>
                    </div>
                    <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
                        <div className="flex items-center justify-between mb-3">
                            <MdTrendingDown className="text-xl text-orange-500" />
                            <span className="text-content-muted text-xs">Actual</span>
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold text-content">
                            {formatVND(displaySummary?.actualCost || 0)}
                        </h3>
                        <p className="text-content-muted text-xs sm:text-sm">Production exports</p>
                    </div>
                    <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
                        <div className="flex items-center justify-between mb-3">
                            <MdInventory className="text-xl text-brand" />
                            <span className="text-content-muted text-xs">Variance</span>
                        </div>
                        <h3 className={`text-lg sm:text-xl font-bold ${varianceClass(displaySummary?.varianceCost || 0)}`}>
                            {formatVND(displaySummary?.varianceCost || 0)}
                        </h3>
                        <p className="text-content-muted text-xs sm:text-sm">Actual minus theoretical</p>
                    </div>
                    <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
                        <div className="flex items-center justify-between mb-3">
                            <MdReceipt className="text-xl text-brand" />
                            <span className="text-content-muted text-xs">Orders</span>
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold text-content">
                            {displaySummary?.completedOrderCount || 0}
                        </h3>
                        <p className="text-content-muted text-xs sm:text-sm">Completed in this period</p>
                    </div>
                </div>

                {displayScope === "all" && filteredStoreSummaries?.length > 0 && (
                    <StoreSummariesTable
                        title="Variance by Store"
                        summaries={filteredStoreSummaries}
                        columns={[
                            {
                                key: "theoreticalCost",
                                label: "Theoretical",
                                format: (row) => formatVND(row.summary?.theoreticalCost || 0),
                            },
                            {
                                key: "actualCost",
                                label: "Actual",
                                format: (row) => formatVND(row.summary?.actualCost || 0),
                            },
                            {
                                key: "varianceCost",
                                label: "Variance",
                                format: (row) => formatVND(row.summary?.varianceCost || 0),
                            },
                        ]}
                    />
                )}

                {filteredItems.length > 0 && (
                    <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
                        <h2 className="text-xl font-semibold text-content mb-4">Material variance</h2>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="border-b border-line">
                                        {displayScope === "all" && (
                                            <th className="text-left py-3 px-2 text-content-muted text-xs font-medium">Store</th>
                                        )}
                                        <th className="text-left py-3 px-2 text-content-muted text-xs font-medium">Item</th>
                                        <th className="text-right py-3 px-2 text-content-muted text-xs font-medium">Unit</th>
                                        <th className="text-right py-3 px-2 text-content-muted text-xs font-medium">Theoretical</th>
                                        <th className="text-right py-3 px-2 text-content-muted text-xs font-medium">Actual</th>
                                        <th className="text-right py-3 px-2 text-content-muted text-xs font-medium">Var qty</th>
                                        <th className="text-right py-3 px-2 text-content-muted text-xs font-medium">Var %</th>
                                        <th className="text-right py-3 px-2 text-content-muted text-xs font-medium">Var VND</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredItems.map((item) => {
                                        const rowKey = `${item.storeId}-${item.storageItemId}`;
                                        const open = openRows.has(rowKey);
                                        return (
                                            <Fragment key={rowKey}>
                                                <tr
                                                    className="border-b border-line hover:bg-surface-raised cursor-pointer"
                                                    onClick={() => toggleRow(rowKey)}
                                                    onKeyDown={(event) => {
                                                        if (event.key === "Enter" || event.key === " ") {
                                                            event.preventDefault();
                                                            toggleRow(rowKey);
                                                        }
                                                    }}
                                                    tabIndex={0}
                                                    aria-expanded={open}
                                                >
                                                    {displayScope === "all" && (
                                                        <td className="py-3 px-2 text-content-muted text-xs whitespace-nowrap">
                                                            {item.storeName}
                                                        </td>
                                                    )}
                                                    <td className="py-3 px-2">
                                                        <div className="flex items-start gap-2">
                                                            <MdKeyboardArrowDown
                                                                size={18}
                                                                className={`mt-0.5 flex-shrink-0 text-content-muted transition-transform ${open ? "rotate-180" : ""}`}
                                                            />
                                                            <div className="flex flex-col">
                                                                <span className="text-content font-medium text-sm">{item.name}</span>
                                                                <span className="text-content-muted text-xs">{item.code}</span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-2 text-right text-content-muted text-xs">{item.unit}</td>
                                                    <td className="py-3 px-2 text-right text-content text-sm">
                                                        {formatQty(item.theoreticalQty)}
                                                    </td>
                                                    <td className="py-3 px-2 text-right text-content text-sm">
                                                        {formatQty(item.actualQty)}
                                                    </td>
                                                    <td className={`py-3 px-2 text-right text-sm font-medium ${varianceClass(item.varianceQty)}`}>
                                                        {formatQty(item.varianceQty)}
                                                    </td>
                                                    <td className={`py-3 px-2 text-right text-sm ${varianceClass(item.varianceQty)}`}>
                                                        {formatPct(item.variancePct)}
                                                    </td>
                                                    <td className={`py-3 px-2 text-right text-sm font-medium ${varianceClass(item.varianceCost)}`}>
                                                        {formatVND(item.varianceCost)}
                                                    </td>
                                                </tr>
                                                {open && (
                                                    <tr className="border-b border-line bg-surface">
                                                        <td colSpan={columnCount} className="px-3 py-3">
                                                            <VarianceMovements
                                                                storeId={item.storeId}
                                                                storageItemId={item.storageItemId}
                                                                startDate={params.startDate}
                                                                endDate={params.endDate}
                                                                scopeAll={isOrgAdmin}
                                                            />
                                                        </td>
                                                    </tr>
                                                )}
                                            </Fragment>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

MaterialVariance.propTypes = {
    dateFilter: PropTypes.string.isRequired,
    customDateRange: PropTypes.shape({
        startDate: PropTypes.string,
        endDate: PropTypes.string,
    }).isRequired,
};

export default MaterialVariance;
