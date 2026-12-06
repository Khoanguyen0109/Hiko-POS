import type { NextFunction, Request, Response } from "express";
import createHttpError from "http-errors";
import mongoose from "mongoose";
import StorageItem from "../models/storageItemModel.js";
import StorageImport from "../models/storageImportModel.js";
import StorageExport from "../models/storageExportModel.js";
import Store from "../models/storeModel.js";
import StoreUser from "../models/storeUserModel.js";
import { userRoles } from "../constants/user.js";
import { formatVietnamTime, getDateRangeVietnam } from "../utils/dateUtils.js";
import { pairTransfers, type TransferLeg } from "../services/transferReconcileService.js";

type IdLike = { toString(): string };

interface OverviewItemDoc {
    _id: IdLike;
    store: IdLike;
    name: string;
    code: string;
    description?: string;
    category?: string;
    unit: string;
    contentQuantity?: number;
    contentUnit?: string;
    currentStock: number;
    minStock: number;
    maxStock: number;
    averageCost: number;
    lastPurchaseCost: number;
    isActive: boolean;
}

interface StoreCell {
    itemId: string;
    currentStock: number;
    minStock: number;
    maxStock: number;
    isActive: boolean;
    isLowStock: boolean;
    isOutOfStock: boolean;
    averageCost: number;
    lastPurchaseCost: number;
    unit: string;
}

interface StockExtreme {
    storeId: string;
    storeName: string;
    storeCode: string;
    stock: number;
}

interface OverviewRow {
    code: string;
    name: string;
    unit: string;
    category: string;
    description: string;
    contentQuantity: number;
    contentUnit: string;
    minStock: number;
    maxStock: number;
    stores: Record<string, StoreCell>;
    totalStock: number;
    lowStoreCount: number;
    lowest: StockExtreme | null;
    highest: StockExtreme | null;
    gap: number;
}

interface MovementDoc {
    _id: IdLike;
    store: IdLike;
    storageItemId: IdLike;
    quantity: number;
    unit: string;
    exportNumber?: string;
    importNumber?: string;
    destinationStore?: IdLike;
    destinationStoreName?: string;
    sourceStore?: IdLike;
    sourceStoreName?: string;
    exportDate?: Date;
    importDate?: Date;
    createdAt?: Date;
}

interface OverviewStoreRow {
    _id: string;
    name: string;
    code: string;
}

interface OverviewStoreScope {
    stores: OverviewStoreRow[];
    storeIds: mongoose.Types.ObjectId[];
}

async function resolveOverviewStores(req: Request): Promise<OverviewStoreScope> {
    const role = req.user?.role;
    if (role !== userRoles.ADMIN && role !== userRoles.STORE_MANAGER) {
        throw createHttpError(403, "Access denied.");
    }

    const storeQuery = role === userRoles.ADMIN
        ? { isActive: true }
        : await assignedStoreQuery(req);

    if (!storeQuery) {
        return { stores: [], storeIds: [] };
    }

    const docs = await Store.find(storeQuery)
        .select("_id name code")
        .sort({ name: 1 })
        .lean<Array<{ _id: mongoose.Types.ObjectId; name: string; code: string }>>();

    return {
        stores: docs.map((store) => ({
            _id: idString(store._id),
            name: store.name,
            code: store.code,
        })),
        storeIds: docs.map((store) => store._id),
    };
}

async function assignedStoreQuery(req: Request): Promise<{ _id: { $in: mongoose.Types.ObjectId[] }; isActive: true } | null> {
    const assignments = await StoreUser.find({
        user: req.user?._id,
        isActive: true,
    }).select("store").lean<Array<{ store: mongoose.Types.ObjectId }>>();

    const storeIds = assignments.map((row) => row.store).filter(Boolean);
    if (storeIds.length === 0) return null;
    return { _id: { $in: storeIds }, isActive: true };
}

function idString(value: IdLike | string | undefined | null): string {
    if (value === undefined || value === null) return "";
    return typeof value === "string" ? value : value.toString();
}

function finiteNumber(value: unknown): number | null {
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    return value;
}

const getStorageOverview = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const storeScope = await resolveOverviewStores(req);
        const stores = storeScope.stores;

        if (storeScope.storeIds.length === 0) {
            res.status(200).json({ success: true, data: { stores, items: [] } });
            return;
        }

        const docs = await StorageItem.find({
            store: { $in: storeScope.storeIds },
        }).lean<OverviewItemDoc[]>();

        const storeName = new Map(stores.map((store) => [store._id, store]));
        const grouped = new Map<string, OverviewRow>();

        const sortedDocs = [...docs].sort((left, right) => {
            const codeCompare = left.code.localeCompare(right.code);
            if (codeCompare !== 0) return codeCompare;
            return left.name.localeCompare(right.name);
        });

        for (const doc of sortedDocs) {
            const code = doc.code.trim().toUpperCase();
            const storeId = idString(doc.store);
            const storeInfo = storeName.get(storeId);
            if (!code || !storeInfo) continue;

            let row = grouped.get(code);
            if (!row) {
                row = {
                    code,
                    name: doc.name,
                    unit: doc.unit,
                    category: doc.category || "Ingredient",
                    description: doc.description || "",
                    contentQuantity: doc.contentQuantity || 0,
                    contentUnit: doc.contentUnit || "",
                    minStock: doc.minStock ?? 0,
                    maxStock: doc.maxStock ?? 1000,
                    stores: {},
                    totalStock: 0,
                    lowStoreCount: 0,
                    lowest: null,
                    highest: null,
                    gap: 0,
                };
                grouped.set(code, row);
            } else if (doc.isActive && !rowHasActiveTemplate(row)) {
                row.name = doc.name;
                row.unit = doc.unit;
                row.category = doc.category || row.category;
                row.description = doc.description || "";
                if ((doc.contentQuantity || 0) > 0) {
                    row.contentQuantity = doc.contentQuantity || 0;
                    row.contentUnit = doc.contentUnit || "";
                }
                row.minStock = doc.minStock ?? 0;
                row.maxStock = doc.maxStock ?? 1000;
            }

            if ((doc.contentQuantity || 0) > 0 && !(row.contentQuantity > 0)) {
                row.contentQuantity = doc.contentQuantity || 0;
                row.contentUnit = doc.contentUnit || "";
            }

            const currentStock = doc.currentStock ?? 0;
            const minStock = doc.minStock ?? 0;
            const isOutOfStock = currentStock === 0;
            const isLowStock = currentStock > 0 && currentStock <= minStock;
            const cell: StoreCell = {
                itemId: idString(doc._id),
                currentStock,
                minStock,
                maxStock: doc.maxStock ?? 1000,
                isActive: doc.isActive !== false,
                isLowStock,
                isOutOfStock,
                averageCost: doc.averageCost ?? 0,
                lastPurchaseCost: doc.lastPurchaseCost ?? 0,
                unit: doc.unit,
            };

            const existing = row.stores[storeId];
            const preferNew = !existing
                || (cell.isActive && !existing.isActive)
                || (cell.isActive === existing.isActive && currentStock > existing.currentStock);
            if (preferNew) {
                row.stores[storeId] = cell;
            }
        }

        const items = [...grouped.values()].map((row) => {
            const cells = Object.entries(row.stores);
            let totalStock = 0;
            let lowStoreCount = 0;
            let lowest: StockExtreme | null = null;
            let highest: StockExtreme | null = null;

            for (const [storeId, cell] of cells) {
                totalStock += cell.currentStock;
                if (cell.isActive && cell.currentStock <= cell.minStock) {
                    lowStoreCount += 1;
                }
                const storeInfo = storeName.get(storeId);
                const extreme: StockExtreme = {
                    storeId,
                    storeName: storeInfo?.name || "",
                    storeCode: storeInfo?.code || "",
                    stock: cell.currentStock,
                };
                if (!lowest || cell.currentStock < lowest.stock) lowest = extreme;
                if (!highest || cell.currentStock > highest.stock) highest = extreme;
            }

            return {
                ...row,
                totalStock,
                lowStoreCount,
                lowest,
                highest,
                gap: lowest && highest ? highest.stock - lowest.stock : 0,
            };
        });

        items.sort((left, right) => {
            if (right.lowStoreCount !== left.lowStoreCount) {
                return right.lowStoreCount - left.lowStoreCount;
            }
            if (right.gap !== left.gap) return right.gap - left.gap;
            return left.name.localeCompare(right.name);
        });

        res.status(200).json({ success: true, data: { stores, items } });
    } catch (error) {
        next(error);
    }
};

function rowHasActiveTemplate(row: OverviewRow): boolean {
    return Object.values(row.stores).some((cell) => cell.isActive);
}

const patchStorageOverviewItem = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = idString(req.params.id);
        if (!mongoose.Types.ObjectId.isValid(id)) {
            next(createHttpError(400, "Invalid storage item ID"));
            return;
        }

        const item = await StorageItem.findById(id);
        if (!item) {
            next(createHttpError(404, "Storage item not found"));
            return;
        }

        const storeScope = await resolveOverviewStores(req);
        const allowedStoreIds = new Set(storeScope.storeIds.map((storeId) => storeId.toString()));
        if (!allowedStoreIds.has(idString(item.store))) {
            next(createHttpError(403, "You cannot edit an item for this store"));
            return;
        }

        const { minStock, maxStock, isActive } = req.body ?? {};
        const hasMin = minStock !== undefined;
        const hasMax = maxStock !== undefined;
        const hasActive = isActive !== undefined;
        if (!hasMin && !hasMax && !hasActive) {
            next(createHttpError(400, "No fields to update"));
            return;
        }

        if (hasMin) {
            const value = finiteNumber(minStock);
            if (value === null || value < 0) {
                next(createHttpError(400, "Min stock must be a non-negative number"));
                return;
            }
            item.minStock = value;
        }

        if (hasMax) {
            const value = finiteNumber(maxStock);
            if (value === null || value < 0) {
                next(createHttpError(400, "Max stock must be a non-negative number"));
                return;
            }
            item.maxStock = value;
        }

        if (item.maxStock < item.minStock) {
            next(createHttpError(400, "Max stock must be greater than or equal to min stock"));
            return;
        }

        if (hasActive) {
            if (typeof isActive !== "boolean") {
                next(createHttpError(400, "isActive must be a boolean"));
                return;
            }
            item.isActive = isActive;
        }

        await item.save();
        res.status(200).json({
            success: true,
            message: "Storage item updated",
            data: item,
        });
    } catch (error) {
        next(error);
    }
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function defaultRangeStrings(): { from: string; to: string } {
    const now = new Date();
    const past = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
    return {
        from: formatVietnamTime(past, "yyyy-MM-dd"),
        to: formatVietnamTime(now, "yyyy-MM-dd"),
    };
}

function resolveMismatchRange(fromRaw: unknown, toRaw: unknown): { from: string; to: string; start: Date; end: Date } {
    const defaults = defaultRangeStrings();
    const from = typeof fromRaw === "string" && fromRaw ? fromRaw : defaults.from;
    const to = typeof toRaw === "string" && toRaw ? toRaw : defaults.to;
    if (!DATE_PATTERN.test(from) || !DATE_PATTERN.test(to)) {
        throw createHttpError(400, "Dates must be YYYY-MM-DD");
    }
    const range = getDateRangeVietnam(from, to);
    if (!range.start || !range.end || Number.isNaN(range.start.getTime()) || Number.isNaN(range.end.getTime())) {
        throw createHttpError(400, "Invalid date range");
    }
    if (range.start > range.end) {
        throw createHttpError(400, "Start date must be on or before end date");
    }
    return { from, to, start: range.start, end: range.end };
}

function isoDate(value: Date | string | undefined): string {
    if (!value) return new Date().toISOString();
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return new Date().toISOString();
    return date.toISOString();
}

function ageHours(date: string): number {
    const parsed = new Date(date).getTime();
    if (Number.isNaN(parsed)) return 0;
    return Math.max(0, Math.floor((Date.now() - parsed) / 3_600_000));
}

const getTransferMismatches = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const range = resolveMismatchRange(req.query.from, req.query.to);
        const storeScope = await resolveOverviewStores(req);
        if (storeScope.storeIds.length === 0) {
            res.status(200).json({
                success: true,
                data: {
                    from: range.from,
                    to: range.to,
                    notReceived: [],
                    importWithoutExport: [],
                    quantityDiffers: [],
                    matched: [],
                },
            });
            return;
        }

        const visibleStores = { $in: storeScope.storeIds };
        const [exports, imports] = await Promise.all([
            StorageExport.find({
                reason: "to_store",
                status: "completed",
                exportDate: { $gte: range.start, $lte: range.end },
                store: visibleStores,
                destinationStore: visibleStores,
            }).lean<MovementDoc[]>(),
            StorageImport.find({
                source: "from_store",
                status: "completed",
                importDate: { $gte: range.start, $lte: range.end },
                store: visibleStores,
                sourceStore: visibleStores,
            }).lean<MovementDoc[]>(),
        ]);

        const itemIds = [...exports, ...imports].map((row) => row.storageItemId);
        const storeIds = new Set<string>();
        for (const row of exports) {
            storeIds.add(idString(row.store));
            storeIds.add(idString(row.destinationStore));
        }
        for (const row of imports) {
            storeIds.add(idString(row.store));
            storeIds.add(idString(row.sourceStore));
        }

        const [items, stores] = await Promise.all([
            StorageItem.find({ _id: { $in: itemIds } }).select("name code").lean<Array<{ _id: IdLike; name: string; code: string }>>(),
            Store.find({ _id: { $in: [...storeIds] } }).select("name code").lean<Array<{ _id: IdLike; name: string; code: string }>>(),
        ]);

        const itemById = new Map(items.map((item) => [idString(item._id), item]));
        const storeById = new Map(stores.map((store) => [idString(store._id), store]));

        const storeLabel = (storeId: string, fallback?: string) => {
            const store = storeById.get(storeId);
            return store?.name || fallback || "Unknown store";
        };

        const exportLegs: TransferLeg[] = [];
        for (const row of exports) {
            const sourceStoreId = idString(row.store);
            const destinationStoreId = idString(row.destinationStore);
            if (!sourceStoreId || !destinationStoreId) continue;
            const item = itemById.get(idString(row.storageItemId));
            const date = isoDate(row.exportDate || row.createdAt);
            exportLegs.push({
                id: idString(row._id),
                number: row.exportNumber || "",
                itemCode: item?.code || `missing:${idString(row.storageItemId)}`,
                itemName: item?.name || "Unknown item",
                quantity: row.quantity,
                unit: row.unit,
                sourceStoreId,
                sourceStoreName: storeLabel(sourceStoreId),
                destinationStoreId,
                destinationStoreName: storeLabel(destinationStoreId, row.destinationStoreName),
                date,
            });
        }

        const importLegs: TransferLeg[] = [];
        for (const row of imports) {
            const destinationStoreId = idString(row.store);
            const sourceStoreId = idString(row.sourceStore);
            if (!sourceStoreId || !destinationStoreId) continue;
            const item = itemById.get(idString(row.storageItemId));
            const date = isoDate(row.importDate || row.createdAt);
            importLegs.push({
                id: idString(row._id),
                number: row.importNumber || "",
                itemCode: item?.code || `missing:${idString(row.storageItemId)}`,
                itemName: item?.name || "Unknown item",
                quantity: row.quantity,
                unit: row.unit,
                sourceStoreId,
                sourceStoreName: storeLabel(sourceStoreId, row.sourceStoreName),
                destinationStoreId,
                destinationStoreName: storeLabel(destinationStoreId),
                date,
            });
        }

        const paired = pairTransfers(exportLegs, importLegs);
        res.status(200).json({
            success: true,
            data: {
                from: range.from,
                to: range.to,
                notReceived: paired.notReceived.map((row) => ({
                    ...row,
                    ageHours: ageHours(row.date),
                })),
                importWithoutExport: paired.importWithoutExport,
                quantityDiffers: paired.quantityDiffers,
                matched: paired.matched,
            },
        });
    } catch (error) {
        next(error);
    }
};

export { getStorageOverview, patchStorageOverviewItem, getTransferMismatches, resolveOverviewStores };
