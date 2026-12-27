import { useMemo } from "react";
import PropTypes from "prop-types";
import { useGetStorageAnalyticsQuery } from "@/redux/api/endpoints";
import { MdStorage, MdWarning, MdTrendingUp, MdTrendingDown } from "react-icons/md";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import LoadingState from "@/components/shared/LoadingState";
import StoreSummariesTable from "./StoreSummariesTable";
import { getDateRangeByPeriod, getVietnamToday } from "@/shared/lib/date";
import { formatVND } from "@/shared/lib/money";

const StorageAnalytics = ({ dateFilter, customDateRange }) => {
    const { isAdmin: isOrgAdmin } = useAuthRole();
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
                    const { start } = getDateRangeByPeriod('thisWeek');
                    next.startDate = start;
                    next.endDate = today;
                    break;
                }
                case "month": {
                    const { start } = getDateRangeByPeriod('thisMonth');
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

    const { data: analytics, isLoading: loading, error } = useGetStorageAnalyticsQuery(params);
    const summary = analytics?.summary;
    const items = analytics?.items || [];
    const storeSummaries = analytics?.storeSummaries;
    const scope = analytics?.scope;

    if (loading) {
        return <LoadingState message="Loading storage analytics..." />;
    }

    if (error) {
        return (
            <div className="text-center py-12">
                <MdStorage className="mx-auto text-6xl text-red-500 mb-4" />
                <p className="text-red-400 text-lg mb-2">Error loading analytics</p>
                <p className="text-content-muted text-sm">{error?.data || "Failed to load storage analytics"}</p>
            </div>
        );
    }

    if (!summary || items.length === 0) {
        return (
            <div className="text-center py-12">
                <MdStorage className="mx-auto text-6xl text-content-muted mb-4" />
                <p className="text-content-muted text-lg">No storage data available</p>
                <p className="text-content-muted text-sm mt-2">Create some storage items and import/export records first</p>
            </div>
        );
    }

    return (
        <div className="container mx-auto px-4 md:px-6">
            <div className="space-y-4 sm:space-y-6 lg:space-y-8">
                {scope === "all" && (
                    <p className="text-sm text-content-muted">All stores · storage inventory analytics</p>
                )}

                {/* Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
                    <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
                        <div className="flex items-center justify-between mb-3 sm:mb-4">
                            <MdStorage className="text-xl sm:text-2xl text-brand" />
                            <span className="text-content-muted text-xs sm:text-sm">Total</span>
                        </div>
                        <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-content mb-1">
                            {summary.totalItems}
                        </h3>
                        <p className="text-content-muted text-xs sm:text-sm">Storage Items</p>
                    </div>

                    <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
                        <div className="flex items-center justify-between mb-3 sm:mb-4">
                            <MdWarning className="text-xl sm:text-2xl text-red-500" />
                            <span className="text-content-muted text-xs sm:text-sm">Low Stock</span>
                        </div>
                        <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-content mb-1">
                            {summary.lowStockItems}
                        </h3>
                        <p className="text-content-muted text-xs sm:text-sm">Items Below Minimum</p>
                    </div>

                    <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
                        <div className="flex items-center justify-between mb-3 sm:mb-4">
                            <MdTrendingUp className="text-xl sm:text-2xl text-green-500" />
                            <span className="text-content-muted text-xs sm:text-sm">Imports</span>
                        </div>
                        <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-content mb-1">
                            {formatVND(summary.totalImportCost)}
                        </h3>
                        <p className="text-content-muted text-xs sm:text-sm">Total Import Cost</p>
                    </div>

                    <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
                        <div className="flex items-center justify-between mb-3 sm:mb-4">
                            <MdTrendingDown className="text-xl sm:text-2xl text-orange-500" />
                            <span className="text-content-muted text-xs sm:text-sm">Exports</span>
                        </div>
                        <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-content mb-1">
                            {formatVND(summary.totalExportCost)}
                        </h3>
                        <p className="text-content-muted text-xs sm:text-sm">Total Export Cost</p>
                    </div>
                </div>

                {storeSummaries?.length > 0 && (
                    <StoreSummariesTable
                        title="Storage by Store"
                        summaries={storeSummaries}
                        columns={[
                            { key: "totalItems", label: "Items", format: (row) => row.summary?.totalItems ?? 0 },
                            { key: "lowStockItems", label: "Low Stock", format: (row) => row.summary?.lowStockItems ?? 0 },
                            { key: "totalImportCost", label: "Import Cost", format: (row) => formatVND(row.summary?.totalImportCost || 0) },
                            { key: "totalExportCost", label: "Export Cost", format: (row) => formatVND(row.summary?.totalExportCost || 0) },
                        ]}
                    />
                )}

                {/* Storage Items Table */}
                <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
                    <div className="flex items-center gap-3 mb-4 sm:mb-6">
                        <MdStorage className="text-brand" size={24} />
                        <h2 className="text-xl font-semibold text-content">Storage Items Overview</h2>
                    </div>
                    
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-line">
                                    {scope === "all" && (
                                        <th className="text-left py-3 px-2 sm:px-4 text-content-muted text-xs sm:text-sm font-medium">Store</th>
                                    )}
                                    <th className="text-left py-3 px-2 sm:px-4 text-content-muted text-xs sm:text-sm font-medium">Item</th>
                                    <th className="text-right py-3 px-2 sm:px-4 text-content-muted text-xs sm:text-sm font-medium">Stock</th>
                                    <th className="text-right py-3 px-2 sm:px-4 text-content-muted text-xs sm:text-sm font-medium">Import Cost</th>
                                    <th className="text-right py-3 px-2 sm:px-4 text-content-muted text-xs sm:text-sm font-medium">Export Cost</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.map((item) => {
                                    const isOut = item.currentStock === 0;
                                    const isLow = item.isLowStock;
                                    const rowBg = isOut
                                        ? "bg-red-500/15 hover:bg-red-500/25 border-l-4 border-l-red-500"
                                        : isLow
                                        ? "bg-yellow-500/15 hover:bg-yellow-500/25 border-l-4 border-l-yellow-400"
                                        : "hover:bg-surface-raised";
                                    return (
                                        <tr
                                            key={item._id}
                                            className={`border-b border-line transition-colors ${rowBg}`}
                                        >
                                            {scope === "all" && (
                                                <td className="py-3 px-2 sm:px-4 text-content-muted text-xs sm:text-sm whitespace-nowrap">
                                                    {item.storeName}
                                                </td>
                                            )}
                                            <td className="py-3 px-2 sm:px-4">
                                                <div className="flex flex-col">
                                                    <span className="text-content font-medium text-sm sm:text-base">
                                                        {item.name}
                                                    </span>
                                                    <span className="text-content-muted text-xs">{item.code}</span>
                                                </div>
                                            </td>
                                            <td className="py-3 px-2 sm:px-4 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    {(isOut || isLow) && (
                                                        <MdWarning className={`flex-shrink-0 ${isOut ? "text-red-400" : "text-yellow-400"}`} size={14} />
                                                    )}
                                                    <span className={`font-semibold text-sm sm:text-base ${
                                                        isOut ? "text-red-400" : isLow ? "text-yellow-300" : "text-content"
                                                    }`}>
                                                        {item.currentStock}
                                                    </span>
                                                    <span className="text-content-muted text-xs">/ {item.minStock} {item.unit}</span>
                                                </div>
                                            </td>
                                            <td className="py-3 px-2 sm:px-4 text-right">
                                                <span className="text-green-400 font-medium text-xs sm:text-sm">
                                                    {formatVND(item.totalImportCost)}
                                                </span>
                                            </td>
                                            <td className="py-3 px-2 sm:px-4 text-right">
                                                <span className="text-orange-400 font-medium text-xs sm:text-sm">
                                                    {formatVND(item.totalExportCost)}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

StorageAnalytics.propTypes = {
    dateFilter: PropTypes.string.isRequired,
    customDateRange: PropTypes.shape({
        startDate: PropTypes.string,
        endDate: PropTypes.string,
    }).isRequired,
};

export default StorageAnalytics;
