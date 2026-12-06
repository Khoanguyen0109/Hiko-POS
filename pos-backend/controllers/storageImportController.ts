// @ts-nocheck
import type { MongoFilter } from "../types/mongo.js";

import createHttpError from "http-errors";
import mongoose from "mongoose";
import StorageImport, { STORAGE_IMPORT_SOURCES } from "../models/storageImportModel.js";
import StorageItem from "../models/storageItemModel.js";
import Supplier from "../models/supplierModel.js";
import { Spending, SpendingCategory } from "../models/spendingModel.js";
import { resolveOtherStore } from "../utils/relatedStore.js";
import { importPriceBlockReason } from "../utils/importPriceGuard.js";

const isFromStoreImport = (source: string) => source === "from_store";

const INGREDIENT_CATEGORY_NAME = "Ingredient";

const isDuplicateKeyError = (error: unknown): boolean =>
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: number }).code === 11000;

// Spending categories are globally unique by name (see spendingModel name index).
// Reuse the existing "Ingredient" category for all stores.
const getIngredientCategory = async () => {
    const category = await SpendingCategory.findOne({ name: INGREDIENT_CATEGORY_NAME });
    if (category) {
        return category;
    }

    try {
        return await SpendingCategory.findOneAndUpdate(
            { name: INGREDIENT_CATEGORY_NAME },
            {
                $setOnInsert: {
                    name: INGREDIENT_CATEGORY_NAME,
                    description: "Storage imports and ingredient purchases",
                    color: "#10B981",
                    isActive: true,
                },
            },
            { upsert: true, new: true, runValidators: true }
        );
    } catch (error) {
        if (isDuplicateKeyError(error)) {
            const existing = await SpendingCategory.findOne({
                name: INGREDIENT_CATEGORY_NAME,
            });
            if (existing) return existing;
        }
        throw error;
    }
};

// Create import record
const createStorageImport = async (req, res, next) => {
    try {
        const { _id: userId, name: userName } = req.user || {};
        const {
            storageItemId,
            quantity,
            unitCost,
            supplierId,
            supplierInvoice,
            notes,
            source: rawSource,
            sourceStore
        } = req.body;

        const source = rawSource || "supplier";
        if (!STORAGE_IMPORT_SOURCES.includes(source)) {
            return next(createHttpError(400, `Source must be one of: ${STORAGE_IMPORT_SOURCES.join(", ")}`));
        }

        // Validate required fields
        if (!storageItemId || !mongoose.Types.ObjectId.isValid(storageItemId)) {
            return next(createHttpError(400, "Valid storage item ID is required"));
        }

        if (!quantity || quantity <= 0) {
            return next(createHttpError(400, "Quantity must be greater than 0"));
        }

        // Validate storage item exists and is active
        const storageItem = await StorageItem.findById(storageItemId);
        if (!storageItem) {
            return next(createHttpError(404, "Storage item not found"));
        }
        if (!storageItem.isActive) {
            return next(createHttpError(400, "Storage item is not active"));
        }

        let resolvedUnitCost: number;
        if (isFromStoreImport(source)) {
            if (unitCost !== undefined && unitCost !== null) {
                if (typeof unitCost !== "number" || unitCost < 0) {
                    return next(createHttpError(400, "Unit cost must be a non-negative number"));
                }
                resolvedUnitCost = unitCost;
            } else {
                resolvedUnitCost = storageItem.averageCost ?? storageItem.lastPurchaseCost ?? 0;
            }
        } else if (typeof unitCost !== "number" || unitCost < 0) {
            return next(createHttpError(400, "Unit cost must be a non-negative number"));
        } else {
            resolvedUnitCost = unitCost;
        }

        if (typeof unitCost === "number") {
            const priceError = importPriceBlockReason(resolvedUnitCost, storageItem);
            if (priceError) {
                return next(createHttpError(400, priceError));
            }
        }

        let sourceStoreId;
        let sourceStoreName;
        if (isFromStoreImport(source)) {
            const related = await resolveOtherStore(
                sourceStore,
                req.store._id,
                "Source store"
            );
            sourceStoreId = related.storeId;
            sourceStoreName = related.storeName;
        }

        // Internal store transfers do not use a supplier
        let supplier: { isActive?: boolean; name?: string } | null = null;
        let supplierName: string | null = null;
        if (!isFromStoreImport(source) && supplierId) {
            if (!mongoose.Types.ObjectId.isValid(supplierId)) {
                return next(createHttpError(400, "Invalid supplier ID"));
            }
            supplier = await Supplier.findById(supplierId);
            if (!supplier) {
                return next(createHttpError(404, "Supplier not found"));
            }
            if (!supplier.isActive) {
                return next(createHttpError(400, "Supplier is not active"));
            }
            supplierName = supplier.name ?? null;
        }

        // Generate import number
        const importNumber = await StorageImport.generateImportNumber();

        // Calculate total cost
        const totalCost = quantity * resolvedUnitCost;

        // Purchases create an expense; transfers from another store do not
        let spending = null;
        if (!isFromStoreImport(source)) {
            const ingredientCategory = await getIngredientCategory();
            spending = new Spending({
                store: req.store._id,
                title: `Import: ${storageItem.name}`,
                amount: totalCost,
                currency: 'VND',
                category: ingredientCategory._id,
                vendor: supplierId || undefined,
                vendorName: supplierName || undefined,
                paymentStatus: 'paid',
                paymentMethod: 'cash',
                paymentDate: new Date(),
                invoiceNumber: supplierInvoice || undefined,
                notes: notes ? `${notes} (Import: ${importNumber})` : `Import: ${importNumber}`,
                approvalStatus: 'approved',
                createdBy: userId && userName ? { userId, userName } : undefined
            });
            await spending.save();
        }

        // Create import record
        const storageImport = new StorageImport({
            store: req.store._id,
            importNumber,
            storageItemId,
            quantity,
            unit: storageItem.unit,
            unitCost: resolvedUnitCost,
            totalCost,
            source,
            sourceStore: sourceStoreId,
            sourceStoreName,
            supplierId: isFromStoreImport(source) ? undefined : (supplierId || undefined),
            supplierName: isFromStoreImport(source) ? undefined : (supplierName || undefined),
            supplierInvoice: isFromStoreImport(source) ? undefined : (supplierInvoice || undefined),
            notes: notes || undefined,
            spendingId: spending?._id,
            status: 'completed', // Auto-complete on creation
            importedBy: userId && userName ? { userId, userName } : undefined,
            importDate: new Date()
        });
        await storageImport.save();

        // Update storage item stock and costs
        const stockBefore = storageItem.currentStock;
        const stockAfter = stockBefore + quantity;

        // Calculate weighted average cost
        let newAverageCost = storageItem.averageCost;
        if (stockBefore > 0) {
            newAverageCost = (
                (stockBefore * storageItem.averageCost) + (quantity * resolvedUnitCost)
            ) / (stockBefore + quantity);
        } else {
            newAverageCost = resolvedUnitCost;
        }

        storageItem.currentStock = stockAfter;
        storageItem.averageCost = newAverageCost;
        storageItem.lastPurchaseCost = resolvedUnitCost;
        await storageItem.save();

        // Populate references for response
        await storageImport.populate([
            { path: 'storageItemId', select: 'name code unit' },
            { path: 'supplierId', select: 'name code' }
        ]);

        res.status(201).json({
            success: true,
            message: "Import created successfully!",
            data: storageImport,
            spending: spending || undefined
        });
    } catch (error) {
        next(error);
    }
};

// Get all import records
const getStorageImports = async (req, res, next) => {
    try {
        const {
            storageItemId,
            supplierId,
            source,
            status,
            startDate,
            endDate,
            page = 1,
            limit = 50
        } = req.query;

        // Build query
        let query: MongoFilter = { store: req.store._id };

        if (storageItemId && mongoose.Types.ObjectId.isValid(storageItemId)) {
            query.storageItemId = storageItemId;
        }

        if (supplierId && mongoose.Types.ObjectId.isValid(supplierId)) {
            query.supplierId = supplierId;
        }

        if (source && STORAGE_IMPORT_SOURCES.includes(String(source))) {
            query.source = source;
        }

        if (status) {
            query.status = status;
        }

        if (startDate || endDate) {
            const importDate: MongoFilter = {};
            if (startDate) {
                importDate.$gte = new Date(String(startDate));
            }
            if (endDate) {
                const end = new Date(String(endDate));
                end.setHours(23, 59, 59, 999);
                importDate.$lte = end;
            }
            query.importDate = importDate;
        }

        // Pagination
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const skip = (pageNum - 1) * limitNum;

        // Execute query
        const [imports, totalCount] = await Promise.all([
            StorageImport.find(query)
                .populate('storageItemId', 'name code unit')
                .populate('supplierId', 'name code')
                .populate('importedBy.userId', 'name')
                .sort({ importDate: -1 })
                .skip(skip)
                .limit(limitNum)
                .lean(),
            StorageImport.countDocuments(query)
        ]);

        res.status(200).json({
            success: true,
            data: imports,
            pagination: {
                page: pageNum,
                limit: limitNum,
                total: totalCount,
                pages: Math.ceil(totalCount / limitNum)
            }
        });
    } catch (error) {
        next(error);
    }
};

// Get import record by ID
const getStorageImportById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(400, "Invalid import ID"));
        }

        const importRecord = await StorageImport.findOne({ _id: id, store: req.store._id })
            .populate('storageItemId')
            .populate('supplierId')
            .populate('importedBy.userId', 'name')
            .populate('spendingId')
            .lean();

        if (!importRecord) {
            return next(createHttpError(404, "Import record not found"));
        }

        res.status(200).json({
            success: true,
            data: importRecord
        });
    } catch (error) {
        next(error);
    }
};

// Update import record
const updateStorageImport = async (req, res, next) => {
    try {
        const { id } = req.params;
        const {
            quantity,
            unitCost,
            supplierId,
            supplierInvoice,
            notes,
            source,
            sourceStore,
            status
        } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(400, "Invalid import ID"));
        }

        const importRecord = await StorageImport.findOne({ _id: id, store: req.store._id });
        if (!importRecord) {
            return next(createHttpError(404, "Import record not found"));
        }

        // Can only update pending imports
        if (importRecord.status !== 'pending' && status !== 'cancelled') {
            return next(createHttpError(400, "Can only update pending imports or cancel completed imports"));
        }

        const storageItem = await StorageItem.findById(importRecord.storageItemId);
        if (!storageItem) {
            return next(createHttpError(404, "Storage item not found"));
        }

        // Handle status change to cancelled
        if (status === 'cancelled' && importRecord.status === 'completed') {
            // Reverse stock changes
            storageItem.currentStock -= importRecord.quantity;
            // Note: Average cost reversal is complex, so we'll leave it as is
            await storageItem.save();

            importRecord.status = 'cancelled';
            await importRecord.save();

            return res.status(200).json({
                success: true,
                message: "Import cancelled successfully!",
                data: importRecord
            });
        }

        if (typeof unitCost === "number") {
            if (unitCost < 0) {
                return next(createHttpError(400, "Unit cost must be a non-negative number"));
            }
            const priceError = importPriceBlockReason(unitCost, storageItem);
            if (priceError) {
                return next(createHttpError(400, priceError));
            }
        }

        // Update fields
        let stockChanged = false;
        let costChanged = false;

        if (quantity !== undefined && quantity !== importRecord.quantity) {
            if (quantity <= 0) {
                return next(createHttpError(400, "Quantity must be greater than 0"));
            }
            stockChanged = true;
            importRecord.quantity = quantity;
        }

        if (unitCost !== undefined && unitCost !== importRecord.unitCost) {
            if (unitCost < 0) {
                return next(createHttpError(400, "Unit cost must be a non-negative number"));
            }
            costChanged = true;
            importRecord.unitCost = unitCost;
        }

        // Recalculate total cost if quantity or unitCost changed
        if (stockChanged || costChanged) {
            importRecord.totalCost = importRecord.quantity * importRecord.unitCost;
        }

        if (source !== undefined) {
            if (!STORAGE_IMPORT_SOURCES.includes(source)) {
                return next(createHttpError(400, `Source must be one of: ${STORAGE_IMPORT_SOURCES.join(", ")}`));
            }
            importRecord.source = source;
            if (isFromStoreImport(source)) {
                importRecord.supplierId = undefined;
                importRecord.supplierName = undefined;
                importRecord.supplierInvoice = undefined;
            } else {
                importRecord.sourceStore = undefined;
                importRecord.sourceStoreName = undefined;
            }
        }

        if (isFromStoreImport(importRecord.source) && sourceStore !== undefined) {
            const related = await resolveOtherStore(
                sourceStore,
                req.store._id,
                "Source store"
            );
            importRecord.sourceStore = related.storeId;
            importRecord.sourceStoreName = related.storeName;
        } else if (isFromStoreImport(importRecord.source) && !importRecord.sourceStore) {
            return next(createHttpError(400, "Source store is required"));
        }

        // Update supplier if provided (ignored for from-store transfers)
        if (supplierId !== undefined && !isFromStoreImport(importRecord.source)) {
            if (supplierId && mongoose.Types.ObjectId.isValid(supplierId)) {
                const supplier = await Supplier.findById(supplierId);
                if (!supplier) {
                    return next(createHttpError(404, "Supplier not found"));
                }
                importRecord.supplierId = supplierId;
                importRecord.supplierName = supplier.name;
            } else {
                importRecord.supplierId = undefined;
                importRecord.supplierName = undefined;
            }
        }

        if (supplierInvoice !== undefined && !isFromStoreImport(importRecord.source)) {
            importRecord.supplierInvoice = supplierInvoice ? supplierInvoice.trim() : undefined;
        }

        if (notes !== undefined) {
            importRecord.notes = notes ? notes.trim() : undefined;
        }

        if (status && status !== importRecord.status) {
            // Handle status change to completed
            if (status === 'completed' && importRecord.status === 'pending') {
                // Update stock
                const stockBefore = storageItem.currentStock;
                const stockAfter = stockBefore + importRecord.quantity;

                // Calculate weighted average cost
                let newAverageCost = storageItem.averageCost;
                if (stockBefore > 0) {
                    newAverageCost = (
                        (stockBefore * storageItem.averageCost) + (importRecord.quantity * importRecord.unitCost)
                    ) / (stockBefore + importRecord.quantity);
                } else {
                    newAverageCost = importRecord.unitCost;
                }

                storageItem.currentStock = stockAfter;
                storageItem.averageCost = newAverageCost;
                storageItem.lastPurchaseCost = importRecord.unitCost;
                await storageItem.save();
            }
            importRecord.status = status;
        }

        await importRecord.save();

        // Update spending record if total cost changed
        if (costChanged && importRecord.spendingId) {
            const spending = await Spending.findById(importRecord.spendingId);
            if (spending) {
                spending.amount = importRecord.totalCost;
                if (importRecord.supplierId) {
                    spending.vendor = importRecord.supplierId;
                    spending.vendorName = importRecord.supplierName;
                }
                await spending.save();
            }
        }

        await importRecord.populate([
            { path: 'storageItemId', select: 'name code unit' },
            { path: 'supplierId', select: 'name code' }
        ]);

        res.status(200).json({
            success: true,
            message: "Import updated successfully!",
            data: importRecord
        });
    } catch (error) {
        next(error);
    }
};

// Cancel import record
const cancelStorageImport = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(400, "Invalid import ID"));
        }

        const importRecord = await StorageImport.findOne({ _id: id, store: req.store._id });
        if (!importRecord) {
            return next(createHttpError(404, "Import record not found"));
        }

        if (importRecord.status === 'cancelled') {
            return next(createHttpError(400, "Import is already cancelled"));
        }

        const storageItem = await StorageItem.findById(importRecord.storageItemId);
        if (!storageItem) {
            return next(createHttpError(404, "Storage item not found"));
        }

        // Reverse stock changes if import was completed
        if (importRecord.status === 'completed') {
            storageItem.currentStock -= importRecord.quantity;
            // Note: Average cost reversal is complex, so we'll leave it as is
            await storageItem.save();
        }

        importRecord.status = 'cancelled';
        await importRecord.save();

        res.status(200).json({
            success: true,
            message: "Import cancelled successfully!",
            data: importRecord
        });
    } catch (error) {
        next(error);
    }
};

export {
    createStorageImport,
    getStorageImports,
    getStorageImportById,
    updateStorageImport,
    cancelStorageImport
};