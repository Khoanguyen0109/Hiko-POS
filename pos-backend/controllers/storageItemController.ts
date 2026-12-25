import type { MongoFilter } from "../types/mongo.js";

import createHttpError from "http-errors";
import mongoose from "mongoose";
import StorageItem from "../models/storageItemModel.js";
import StorageImport from "../models/storageImportModel.js";
import StorageExport from "../models/storageExportModel.js";
import Store from "../models/storeModel.js";
import StoreUser from "../models/storeUserModel.js";
import { userRoles } from "../constants/user.js";
import { getDateRangeVietnam } from "../utils/dateUtils.js";
import { resolveAnalyticsStoreScope } from "../utils/analyticsStoreScope.js";
import { resolveOverviewStores } from "./storageOverviewController.js";
import { PACKAGING_UNITS } from "../utils/unitConversion.js";

const VALID_UNITS = ["kg", "g", "liter", "ml", "piece", "pack", "box", "bag"];
const VALID_CONTENT_UNITS = ["kg", "g", "liter", "ml", "piece"] as const;
type ContentUnit = typeof VALID_CONTENT_UNITS[number];

function validatePackageContent(
    unit: string,
    contentQuantity?: number,
    contentUnit?: string
): string | null {
    const isPackaging = PACKAGING_UNITS.includes(unit as typeof PACKAGING_UNITS[number]);
    // An item that is not counted in packages is stored with a content of 0.
    const hasContentQuantity = contentQuantity !== undefined && contentQuantity !== null
        && (isPackaging || contentQuantity !== 0);
    const hasContentUnit = contentUnit !== undefined && contentUnit !== null && contentUnit !== "";

    if (hasContentQuantity || hasContentUnit) {
        if (!hasContentQuantity || typeof contentQuantity !== "number" || contentQuantity <= 0) {
            return "Content quantity must be a positive number (e.g. 1000 for 1 box = 1000 ml)";
        }

        if (!hasContentUnit || !VALID_CONTENT_UNITS.includes(contentUnit as ContentUnit)) {
            return `Content unit must be one of: ${VALID_CONTENT_UNITS.join(", ")}`;
        }
    }

    if (isPackaging && !hasContentQuantity) {
        return "Packaging units (box, pack, bag) require content quantity and content unit (e.g. 1 box = 1000 ml)";
    }

    return null;
}

function applyPackageContentFields(
    item: InstanceType<typeof StorageItem>,
    unit: string,
    contentQuantity?: number,
    contentUnit?: string
) {
    const isPackaging = PACKAGING_UNITS.includes(unit as typeof PACKAGING_UNITS[number]);

    if (isPackaging && contentQuantity && contentQuantity > 0 && contentUnit) {
        item.contentQuantity = contentQuantity;
        item.contentUnit = contentUnit as ContentUnit;
        return;
    }

    item.contentQuantity = 0;
    item.contentUnit = "";
}

type StorageItemCreateFields = {
    name: string;
    code: string;
    description?: string;
    category: string;
    unit: string;
    minStock: number;
    maxStock: number;
    averageCost: number;
    lastPurchaseCost: number;
    contentQuantity?: number;
    contentUnit?: string;
};

function packageContentFields(unit: string, contentQuantity?: number, contentUnit?: string) {
    const isPackaging = PACKAGING_UNITS.includes(unit as typeof PACKAGING_UNITS[number]);
    if (isPackaging && contentQuantity && contentQuantity > 0 && contentUnit) {
        return {
            contentQuantity,
            contentUnit: contentUnit as ContentUnit,
        };
    }
    return {
        contentQuantity: 0,
        contentUnit: "",
    };
}

async function resolveStorageItemTargetStores(req, rawStoreIds: unknown) {
    let requestedIds: mongoose.Types.ObjectId[] = [];

    if (Array.isArray(rawStoreIds) && rawStoreIds.length > 0) {
        const unique = new Set<string>();
        for (const raw of rawStoreIds) {
            const id = String(raw);
            if (!mongoose.Types.ObjectId.isValid(id)) {
                throw createHttpError(400, "Invalid store ID in storeIds");
            }
            unique.add(id);
        }
        requestedIds = [...unique].map((id) => new mongoose.Types.ObjectId(id));
    } else {
        requestedIds = [req.store._id];
    }

    if (req.user.role === userRoles.ADMIN) {
        const stores = await Store.find({
            _id: { $in: requestedIds },
            isActive: true,
        }).select("_id");
        const found = new Set(stores.map((store) => store._id.toString()));
        const missing = requestedIds.filter((id) => !found.has(id.toString()));
        if (missing.length > 0) {
            throw createHttpError(400, "One or more selected stores are invalid or inactive");
        }
        return stores.map((store) => store._id);
    }

    const assignments = await StoreUser.find({
        user: req.user._id,
        store: { $in: requestedIds },
        isActive: true,
    }).select("store");

    const allowed = new Set(assignments.map((row) => row.store.toString()));
    const denied = requestedIds.filter((id) => !allowed.has(id.toString()));
    if (denied.length > 0) {
        throw createHttpError(403, "You cannot create items for one or more selected stores");
    }

    const activeStores = await Store.find({
        _id: { $in: requestedIds },
        isActive: true,
    }).select("_id");
    if (activeStores.length !== requestedIds.length) {
        throw createHttpError(400, "One or more selected stores are invalid or inactive");
    }

    return activeStores.map((store) => store._id);
}

function buildStorageItemDoc(
    storeId: mongoose.Types.ObjectId,
    fields: StorageItemCreateFields,
    userId: mongoose.Types.ObjectId | undefined,
    userName: string | undefined
) {
    const packageFields = packageContentFields(
        fields.unit,
        fields.contentQuantity,
        fields.contentUnit
    );

    return {
        store: storeId,
        name: fields.name,
        code: fields.code,
        description: fields.description,
        category: fields.category,
        unit: fields.unit,
        minStock: fields.minStock,
        maxStock: fields.maxStock,
        averageCost: fields.averageCost,
        lastPurchaseCost: fields.lastPurchaseCost,
        ...packageFields,
        createdBy: userId && userName ? { userId, userName } : undefined,
    };
}

// Add storage item
const addStorageItem = async (req, res, next) => {
    try {
        const { _id: userId, name: userName } = req.user || {};
        const {
            name,
            code,
            description,
            category,
            unit,
            minStock,
            maxStock,
            averageCost,
            lastPurchaseCost,
            contentQuantity,
            contentUnit,
            storeIds,
        } = req.body;

        // Validate required fields
        if (!name || name.trim().length === 0) {
            return next(createHttpError(400, "Name is required"));
        }

        if (!code || code.trim().length === 0) {
            return next(createHttpError(400, "Code is required"));
        }

        if (!unit) {
            return next(createHttpError(400, "Unit is required"));
        }

        const trimmedName = name.trim();
        const normalizedCode = code.trim().toUpperCase();

        let targetStoreIds: mongoose.Types.ObjectId[];
        try {
            targetStoreIds = await resolveStorageItemTargetStores(req, storeIds);
        } catch (storeError) {
            return next(storeError);
        }

        // Check if storage item with same name or code exists (among non-deleted)
        const existingItems = await StorageItem.find({
            store: { $in: targetStoreIds },
            isActive: true,
            $or: [
                { name: trimmedName },
                { code: normalizedCode },
            ],
        }).populate("store", "name code");

        if (existingItems.length > 0) {
            const storeLabels = [...new Set(
                existingItems.map((item) => {
                    const storeDoc = item.store as { name?: string; code?: string } | null;
                    if (storeDoc?.name) {
                        return storeDoc.code ? `${storeDoc.name} (${storeDoc.code})` : storeDoc.name;
                    }
                    return "selected store";
                })
            )];
            return next(createHttpError(
                400,
                `Storage item with this name or code already exists at: ${storeLabels.join(", ")}`
            ));
        }

        // Validate unit enum
        if (!VALID_UNITS.includes(unit)) {
            return next(createHttpError(400, `Unit must be one of: ${VALID_UNITS.join(", ")}`));
        }

        const packageError = validatePackageContent(unit, contentQuantity, contentUnit);
        if (packageError) {
            return next(createHttpError(400, packageError));
        }

        // Validate stock levels
        if (minStock !== undefined && (typeof minStock !== 'number' || minStock < 0)) {
            return next(createHttpError(400, "Min stock must be a non-negative number"));
        }

        if (maxStock !== undefined && (typeof maxStock !== 'number' || maxStock < 0)) {
            return next(createHttpError(400, "Max stock must be a non-negative number"));
        }

        if (minStock !== undefined && maxStock !== undefined && maxStock < minStock) {
            return next(createHttpError(400, "Max stock must be greater than or equal to min stock"));
        }

        // Validate costs
        if (averageCost !== undefined && (typeof averageCost !== 'number' || averageCost < 0)) {
            return next(createHttpError(400, "Average cost must be a non-negative number"));
        }

        if (lastPurchaseCost !== undefined && (typeof lastPurchaseCost !== 'number' || lastPurchaseCost < 0)) {
            return next(createHttpError(400, "Last purchase cost must be a non-negative number"));
        }

        const itemFields: StorageItemCreateFields = {
            name: trimmedName,
            code: normalizedCode,
            description: description ? description.trim() : undefined,
            category: category || "Ingredient",
            unit,
            minStock: minStock || 0,
            maxStock: maxStock || 1000,
            averageCost: averageCost || 0,
            lastPurchaseCost: lastPurchaseCost || 0,
            contentQuantity,
            contentUnit,
        };

        const docs = targetStoreIds.map((storeId) =>
            buildStorageItemDoc(storeId, itemFields, userId, userName)
        );

        const createdItems = await StorageItem.insertMany(docs);
        const storeCount = createdItems.length;

        res.status(201).json({
            success: true,
            message: storeCount === 1
                ? "Storage item created successfully!"
                : `Storage item created in ${storeCount} stores`,
            data: createdItems[0],
            created: createdItems,
            meta: { storeCount },
        });
    } catch (error) {
        next(error);
    }
};

// Get all storage items (non-deleted by default; pass isActive to override)
const getStorageItems = async (req, res, next) => {
    try {
        const {
            category,
            isActive,
            stockStatus,
            search,
            page,
            limit,
            sortBy = 'name',
            sortOrder = 'asc'
        } = req.query;

        // Build query — default to non-deleted (isActive: true)
        let query: MongoFilter = { store: req.store._id };

        if (category && category !== 'all') {
            query.category = category;
        }

        // Default to non-deleted items; pass isActive=all to include inactive/deleted
        if (isActive === 'all') {
            // no isActive filter — return active and inactive
        } else if (isActive !== undefined) {
            query.isActive = isActive === 'true';
        } else {
            query.isActive = true;
        }

        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { code: { $regex: search, $options: 'i' } }
            ];
        }

        // Sort
        const sortOptions = {};
        sortOptions[sortBy] = sortOrder === 'asc' ? 1 : -1;

        // Pagination is off by default; pass page/limit to activate it
        const shouldPaginate = page !== undefined || limit !== undefined;
        const pageNum = shouldPaginate ? parseInt(String(page || 1), 10) : 1;
        const limitNum = shouldPaginate ? parseInt(String(limit || 50), 10) : 0;
        const skip = shouldPaginate ? (pageNum - 1) * limitNum : 0;

        let itemsQuery = StorageItem.find(query).sort(sortOptions);
        if (shouldPaginate) {
            itemsQuery = itemsQuery.skip(skip).limit(limitNum);
        }

        const [items, totalCount] = await Promise.all([
            itemsQuery.lean(),
            StorageItem.countDocuments(query)
        ]);

        // Filter by stock status if needed
        let filteredItems = items;
        if (stockStatus && stockStatus !== 'all') {
            filteredItems = items.filter(item => {
                if (stockStatus === 'low') {
                    return item.currentStock <= item.minStock;
                } else if (stockStatus === 'out') {
                    return item.currentStock === 0;
                } else if (stockStatus === 'inStock') {
                    return item.currentStock > item.minStock;
                }
                return true;
            });
        }

        res.status(200).json({
            success: true,
            data: filteredItems,
            pagination: {
                page: pageNum,
                limit: shouldPaginate ? limitNum : totalCount,
                total: totalCount,
                pages: shouldPaginate ? Math.ceil(totalCount / limitNum) : 1
            }
        });
    } catch (error) {
        next(error);
    }
};

// Get storage item by ID
const getStorageItemById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(400, "Invalid storage item ID"));
        }

        const item = await StorageItem.findOne({ _id: id, store: req.store._id }).lean();

        if (!item) {
            return next(createHttpError(404, "Storage item not found"));
        }

        res.status(200).json({
            success: true,
            data: item
        });
    } catch (error) {
        next(error);
    }
};

// Update storage item
const updateStorageItem = async (req, res, next) => {
    try {
        const { id } = req.params;
        const {
            name,
            code,
            description,
            category,
            unit,
            minStock,
            maxStock,
            averageCost,
            lastPurchaseCost,
            isActive,
            contentQuantity,
            contentUnit
        } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(400, "Invalid storage item ID"));
        }

        const item = await StorageItem.findOne({ _id: id, store: req.store._id });

        if (!item) {
            return next(createHttpError(404, "Storage item not found"));
        }

        // Check if name is being changed and if it conflicts
        if (name && name.trim() !== item.name) {
            const existingItem = await StorageItem.findOne({
                name: name.trim(),
                _id: { $ne: id },
                store: req.store._id,
                isActive: true
            });
            if (existingItem) {
                return next(createHttpError(400, "Storage item with this name already exists"));
            }
            item.name = name.trim();
        }

        // Check if code is being changed and if it conflicts
        if (code && code.trim().toUpperCase() !== item.code) {
            const existingItem = await StorageItem.findOne({
                code: code.trim().toUpperCase(),
                _id: { $ne: id },
                store: req.store._id,
                isActive: true
            });
            if (existingItem) {
                return next(createHttpError(400, "Storage item with this code already exists"));
            }
            item.code = code.trim().toUpperCase();
        }

        // Validate unit enum if being changed
        const nextUnit = unit || item.unit;
        if (unit) {
            if (!VALID_UNITS.includes(unit)) {
                return next(createHttpError(400, `Unit must be one of: ${VALID_UNITS.join(", ")}`));
            }
            item.unit = unit;
        }

        const nextContentQuantity =
            contentQuantity !== undefined ? contentQuantity : item.contentQuantity;
        const nextContentUnit =
            contentUnit !== undefined ? contentUnit : item.contentUnit;

        const packageError = validatePackageContent(
            nextUnit,
            nextContentQuantity,
            nextContentUnit || undefined
        );
        if (packageError) {
            return next(createHttpError(400, packageError));
        }

        if (
            contentQuantity !== undefined ||
            contentUnit !== undefined ||
            unit !== undefined
        ) {
            applyPackageContentFields(
                item,
                nextUnit,
                nextContentQuantity,
                nextContentUnit || undefined
            );
        }

        // Validate stock levels
        if (minStock !== undefined) {
            if (typeof minStock !== 'number' || minStock < 0) {
                return next(createHttpError(400, "Min stock must be a non-negative number"));
            }
            item.minStock = minStock;
        }

        if (maxStock !== undefined) {
            if (typeof maxStock !== 'number' || maxStock < 0) {
                return next(createHttpError(400, "Max stock must be a non-negative number"));
            }
            item.maxStock = maxStock;
        }

        if (item.minStock > item.maxStock) {
            return next(createHttpError(400, "Max stock must be greater than or equal to min stock"));
        }

        // Validate costs
        if (averageCost !== undefined) {
            if (typeof averageCost !== 'number' || averageCost < 0) {
                return next(createHttpError(400, "Average cost must be a non-negative number"));
            }
            item.averageCost = averageCost;
        }

        if (lastPurchaseCost !== undefined) {
            if (typeof lastPurchaseCost !== 'number' || lastPurchaseCost < 0) {
                return next(createHttpError(400, "Last purchase cost must be a non-negative number"));
            }
            item.lastPurchaseCost = lastPurchaseCost;
        }

        // Update other fields
        if (description !== undefined) item.description = description ? description.trim() : undefined;
        if (category !== undefined) item.category = category;
        if (isActive !== undefined) item.isActive = Boolean(isActive);

        await item.save();

        res.status(200).json({
            success: true,
            message: "Storage item updated successfully!",
            data: item
        });
    } catch (error) {
        next(error);
    }
};

// Delete storage item (soft delete — sets isActive to false)
const deleteStorageItem = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(400, "Invalid storage item ID"));
        }

        const item = await StorageItem.findOne({ _id: id, store: req.store._id });

        if (!item) {
            return next(createHttpError(404, "Storage item not found"));
        }

        if (!item.isActive) {
            return next(createHttpError(400, "Storage item is already deleted"));
        }

        item.isActive = false;
        await item.save();

        res.status(200).json({
            success: true,
            message: "Storage item deleted successfully!"
        });
    } catch (error) {
        next(error);
    }
};

// Get low stock items
const getLowStockItems = async (req, res, next) => {
    try {
        const items = await StorageItem.find({
            store: req.store._id,
            isActive: true,
            $expr: { $lte: ['$currentStock', '$minStock'] }
        })
            .sort({ currentStock: 1 })
            .lean();

        res.status(200).json({
            success: true,
            data: items
        });
    } catch (error) {
        next(error);
    }
};

// Get storage analytics
const getStorageAnalytics = async (req, res, next) => {
    try {
        const { startDate, endDate } = req.query;
        const storeScope = await resolveAnalyticsStoreScope(req);

        if (!storeScope.storeMatch) {
            return res.status(200).json({
                success: true,
                data: {
                    scope: storeScope.scope,
                    stores: [],
                    storeSummaries: [],
                    summary: {
                        totalItems: 0,
                        lowStockItems: 0,
                        totalImportCost: 0,
                        totalExportCost: 0,
                        totalImportQuantity: 0,
                        totalExportQuantity: 0
                    },
                    items: []
                }
            });
        }

        // Build date filter for imports/exports using Vietnam timezone
        const dateFilter: MongoFilter = {};
        if (startDate || endDate) {
            const { start, end } = getDateRangeVietnam(startDate, endDate);
            const importDateRange: MongoFilter = {};
            if (start) importDateRange.$gte = start;
            if (end)   importDateRange.$lte = end;
            dateFilter.importDate = importDateRange;
        }

        // Get all active storage items for scoped store(s)
        const items = await StorageItem.find({
            isActive: true,
            store: storeScope.storeMatch
        })
            .sort({ name: 1 })
            .lean();

        // Build export date filter (same structure as import)
        const exportDateFilter: MongoFilter = {};
        if (startDate || endDate) {
            const { start, end } = getDateRangeVietnam(startDate, endDate);
            const exportDateRange: MongoFilter = {};
            if (start) exportDateRange.$gte = start;
            if (end)   exportDateRange.$lte = end;
            exportDateFilter.exportDate = exportDateRange;
        }

        // Get completed imports and exports within date range
        const importFilter = { 
            store: storeScope.storeMatch,
            status: 'completed',
            ...dateFilter
        };
        const exportFilter = { 
            store: storeScope.storeMatch,
            status: 'completed',
            ...exportDateFilter
        };

        const [imports, exports] = await Promise.all([
            StorageImport.find(importFilter).lean(),
            StorageExport.find(exportFilter).lean()
        ]);

        const storeNameById = new Map(
            storeScope.stores.map((store) => [store._id.toString(), store.name])
        );

        // Calculate analytics for each item
        const analyticsData = items.map(item => {
            // Calculate total import quantity and cost for this item
            // Handle both populated and unpopulated storageItemId
            const itemImports = imports.filter(imp => {
                let impItemId;
                if (imp.storageItemId && typeof imp.storageItemId === 'object' && imp.storageItemId._id) {
                    // Populated object
                    impItemId = imp.storageItemId._id.toString();
                } else {
                    // ObjectId or string
                    impItemId = imp.storageItemId?.toString() || imp.storageItemId;
                }
                return impItemId === item._id.toString();
            });
            const totalImportQuantity = itemImports.reduce((sum, imp) => sum + (imp.quantity || 0), 0);
            const totalImportCost = itemImports.reduce((sum, imp) => sum + (imp.totalCost || 0), 0);

            // Calculate total export quantity for this item
            // Handle both populated and unpopulated storageItemId
            const itemExports = exports.filter(exp => {
                let expItemId;
                if (exp.storageItemId && typeof exp.storageItemId === 'object' && exp.storageItemId._id) {
                    // Populated object
                    expItemId = exp.storageItemId._id.toString();
                } else {
                    // ObjectId or string
                    expItemId = exp.storageItemId?.toString() || exp.storageItemId;
                }
                return expItemId === item._id.toString();
            });
            const totalExportQuantity = itemExports.reduce((sum, exp) => sum + (exp.quantity || 0), 0);
            
            // Calculate export cost (quantity * averageCost at time of export)
            // Since we don't store historical averageCost, we'll use current averageCost
            const totalExportCost = totalExportQuantity * (item.averageCost || 0);

            // Current stock is already stored in item.currentStock
            // But we can also verify: initial stock + imports - exports
            // For now, we'll use the stored currentStock value
            const currentStock = item.currentStock;
            const isLowStock = currentStock <= item.minStock;
            const storeId = item.store?.toString?.() || String(item.store);

            return {
                _id: item._id,
                storeId,
                storeName: storeNameById.get(storeId) || 'Unknown',
                name: item.name,
                code: item.code,
                category: item.category,
                unit: item.unit,
                currentStock: currentStock,
                minStock: item.minStock,
                maxStock: item.maxStock,
                averageCost: item.averageCost || 0,
                isLowStock: isLowStock,
                totalImportQuantity: totalImportQuantity,
                totalImportCost: totalImportCost,
                totalExportQuantity: totalExportQuantity,
                totalExportCost: totalExportCost,
                importCount: itemImports.length,
                exportCount: itemExports.length
            };
        });

        // Calculate summary statistics
        const summary = {
            totalItems: items.length,
            lowStockItems: analyticsData.filter(item => item.isLowStock).length,
            totalImportCost: analyticsData.reduce((sum, item) => sum + item.totalImportCost, 0),
            totalExportCost: analyticsData.reduce((sum, item) => sum + item.totalExportCost, 0),
            totalImportQuantity: analyticsData.reduce((sum, item) => sum + item.totalImportQuantity, 0),
            totalExportQuantity: analyticsData.reduce((sum, item) => sum + item.totalExportQuantity, 0)
        };

        const storeSummaries = storeScope.scope === 'all'
            ? storeScope.stores.map((store) => {
                const storeId = store._id.toString();
                const storeItems = analyticsData.filter((item) => item.storeId === storeId);
                return {
                    store: {
                        id: store._id,
                        name: store.name,
                        code: store.code
                    },
                    summary: {
                        totalItems: storeItems.length,
                        lowStockItems: storeItems.filter((item) => item.isLowStock).length,
                        totalImportCost: storeItems.reduce((sum, item) => sum + item.totalImportCost, 0),
                        totalExportCost: storeItems.reduce((sum, item) => sum + item.totalExportCost, 0)
                    }
                };
            })
            : [];

        res.status(200).json({
            success: true,
            data: {
                scope: storeScope.scope,
                stores: storeScope.stores,
                storeSummaries,
                summary,
                items: analyticsData
            }
        });
    } catch (error) {
        next(error);
    }
};

const getStorageItemStores = async (req, res, next) => {
    try {
        const rawCode = req.params.code;
        const code = String(Array.isArray(rawCode) ? rawCode[0] : rawCode || "").trim().toUpperCase();
        if (!code) {
            return next(createHttpError(400, "Item code is required"));
        }

        const scope = await resolveOverviewStores(req);
        const docs = scope.storeIds.length === 0
            ? []
            : await StorageItem.find({
                store: { $in: scope.storeIds },
                code,
            }).select("store isActive").lean<Array<{ _id: mongoose.Types.ObjectId; store: mongoose.Types.ObjectId; isActive?: boolean }>>();

        const byStore = new Map<string, { _id: mongoose.Types.ObjectId; isActive?: boolean }>();
        for (const doc of docs) {
            const storeId = doc.store.toString();
            const current = byStore.get(storeId);
            if (!current || (doc.isActive !== false && current.isActive === false)) {
                byStore.set(storeId, doc);
            }
        }

        res.status(200).json({
            success: true,
            data: scope.stores.map((store) => {
                const copy = byStore.get(store._id);
                const isActive = copy ? copy.isActive !== false : false;
                return {
                    storeId: store._id,
                    store: { _id: store._id, name: store.name, code: store.code },
                    exists: Boolean(copy),
                    isActive,
                    itemId: copy ? copy._id.toString() : null,
                };
            }),
        });
    } catch (error) {
        next(error);
    }
};

export {
    addStorageItem,
    getStorageItems,
    getStorageItemById,
    updateStorageItem,
    deleteStorageItem,
    getLowStockItems,
    getStorageAnalytics,
    getStorageItemStores,
};