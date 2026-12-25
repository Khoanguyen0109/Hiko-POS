// @ts-nocheck
import type { MongoFilter } from "../types/mongo.js";

import createHttpError from "http-errors";
import mongoose from "mongoose";
import StorageExport, { STORAGE_EXPORT_REASONS } from "../models/storageExportModel.js";
import StorageItem from "../models/storageItemModel.js";
import { resolveOtherStore } from "../utils/relatedStore.js";

// Create export record
const createStorageExport = async (req, res, next) => {
    try {
        const { _id: userId, name: userName } = req.user || {};
        const {
            storageItemId,
            quantity,
            reason,
            destinationStore,
            notes
        } = req.body;

        // Validate required fields
        if (!storageItemId || !mongoose.Types.ObjectId.isValid(storageItemId)) {
            return next(createHttpError(400, "Valid storage item ID is required"));
        }

        if (!quantity || quantity <= 0) {
            return next(createHttpError(400, "Quantity must be greater than 0"));
        }

        if (!reason) {
            return next(createHttpError(400, "Reason is required"));
        }

        if (!STORAGE_EXPORT_REASONS.includes(reason)) {
            return next(createHttpError(400, `Reason must be one of: ${STORAGE_EXPORT_REASONS.join(', ')}`));
        }

        // Validate storage item exists and is active
        const storageItem = await StorageItem.findById(storageItemId);
        if (!storageItem) {
            return next(createHttpError(404, "Storage item not found"));
        }
        if (!storageItem.isActive) {
            return next(createHttpError(400, "Storage item is not active"));
        }

        // Validate sufficient stock
        if (storageItem.currentStock < quantity) {
            return next(createHttpError(400, 
                `Insufficient stock available. Current stock: ${storageItem.currentStock}${storageItem.unit}, Required: ${quantity}${storageItem.unit}`
            ));
        }

        let destinationStoreId;
        let destinationStoreName;
        if (reason === "to_store") {
            const related = await resolveOtherStore(
                destinationStore,
                req.store._id,
                "Destination store"
            );
            destinationStoreId = related.storeId;
            destinationStoreName = related.storeName;
        }

        // Generate export number
        const exportNumber = await StorageExport.generateExportNumber();

        // Create export record
        const storageExport = new StorageExport({
            store: req.store._id,
            exportNumber,
            storageItemId,
            quantity,
            unit: storageItem.unit,
            reason,
            destinationStore: destinationStoreId,
            destinationStoreName,
            notes: notes || undefined,
            status: 'completed', // Auto-complete on creation
            exportedBy: userId && userName ? { userId, userName } : undefined,
            exportDate: new Date()
        });
        await storageExport.save();

        // Update storage item stock
        storageItem.currentStock -= quantity;
        await storageItem.save();

        // Populate references for response
        await storageExport.populate([
            { path: 'storageItemId', select: 'name code unit currentStock' },
            { path: 'exportedBy.userId', select: 'name' }
        ]);

        res.status(201).json({
            success: true,
            message: "Export created successfully!",
            data: storageExport
        });
    } catch (error) {
        next(error);
    }
};

// Get all export records
const getStorageExports = async (req, res, next) => {
    try {
        const {
            storageItemId,
            status,
            reason,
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

        if (status) {
            query.status = status;
        }

        if (reason) {
            query.reason = reason;
        }

        if (startDate || endDate) {
            const exportDate: MongoFilter = {};
            if (startDate) {
                exportDate.$gte = new Date(String(startDate));
            }
            if (endDate) {
                const end = new Date(String(endDate));
                end.setHours(23, 59, 59, 999);
                exportDate.$lte = end;
            }
            query.exportDate = exportDate;
        }

        // Pagination
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const skip = (pageNum - 1) * limitNum;

        // Execute query
        const [exports, totalCount] = await Promise.all([
            StorageExport.find(query)
                .populate('storageItemId', 'name code unit')
                .populate('exportedBy.userId', 'name')
                .sort({ exportDate: -1 })
                .skip(skip)
                .limit(limitNum)
                .lean(),
            StorageExport.countDocuments(query)
        ]);

        res.status(200).json({
            success: true,
            data: exports,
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

// Get export record by ID
const getStorageExportById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(400, "Invalid export ID"));
        }

        const exportRecord = await StorageExport.findOne({ _id: id, store: req.store._id })
            .populate('storageItemId')
            .populate('exportedBy.userId', 'name')
            .lean();

        if (!exportRecord) {
            return next(createHttpError(404, "Export record not found"));
        }

        res.status(200).json({
            success: true,
            data: exportRecord
        });
    } catch (error) {
        next(error);
    }
};

// Update export record
const updateStorageExport = async (req, res, next) => {
    try {
        const { id } = req.params;
        const {
            quantity,
            reason,
            destinationStore,
            notes,
            status,
            storageItemId,
            exportDate
        } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(400, "Invalid export ID"));
        }

        const exportRecord = await StorageExport.findOne({ _id: id, store: req.store._id });
        if (!exportRecord) {
            return next(createHttpError(404, "Export record not found"));
        }

        if (exportRecord.status === "cancelled") {
            return next(createHttpError(400, "Cancelled exports cannot be edited"));
        }

        const storageItem = await StorageItem.findById(exportRecord.storageItemId);
        if (!storageItem) {
            return next(createHttpError(404, "Storage item not found"));
        }

        if (status === "cancelled") {
            if (exportRecord.status === "completed") {
                storageItem.currentStock += exportRecord.quantity;
                await storageItem.save();
            }
            exportRecord.status = "cancelled";
            await exportRecord.save();

            return res.status(200).json({
                success: true,
                message: "Export cancelled successfully!",
                data: exportRecord
            });
        }

        const nextQuantity = quantity !== undefined ? Number(quantity) : exportRecord.quantity;
        if (!Number.isFinite(nextQuantity) || nextQuantity <= 0) {
            return next(createHttpError(400, "Quantity must be greater than 0"));
        }

        const nextItemId = storageItemId || exportRecord.storageItemId;
        if (!mongoose.Types.ObjectId.isValid(String(nextItemId))) {
            return next(createHttpError(400, "Valid storage item ID is required"));
        }

        let nextReason = exportRecord.reason;
        if (reason) {
            if (!STORAGE_EXPORT_REASONS.includes(reason)) {
                return next(createHttpError(400, `Reason must be one of: ${STORAGE_EXPORT_REASONS.join(", ")}`));
            }
            nextReason = reason;
        }

        let nextDestinationId = nextReason === "to_store" ? exportRecord.destinationStore : undefined;
        let nextDestinationName = nextReason === "to_store" ? exportRecord.destinationStoreName : undefined;
        if (nextReason === "to_store" && (destinationStore !== undefined || !nextDestinationId)) {
            const related = await resolveOtherStore(
                destinationStore !== undefined ? destinationStore : nextDestinationId,
                req.store._id,
                "Destination store"
            );
            nextDestinationId = related.storeId;
            nextDestinationName = related.storeName;
        }

        let nextExportDate = exportRecord.exportDate;
        if (exportDate !== undefined && exportDate !== null && exportDate !== "") {
            const parsed = new Date(exportDate);
            if (Number.isNaN(parsed.getTime())) {
                return next(createHttpError(400, "Export date is invalid"));
            }
            nextExportDate = parsed;
        }

        const itemChanged = String(nextItemId) !== String(exportRecord.storageItemId);
        const nextItem = itemChanged ? await StorageItem.findById(nextItemId) : storageItem;
        if (!nextItem) {
            return next(createHttpError(404, "Storage item not found"));
        }
        if (String(nextItem.store) !== String(req.store._id)) {
            return next(createHttpError(400, "Storage item does not belong to this store"));
        }
        if (itemChanged && nextItem.isActive === false) {
            return next(createHttpError(400, "Storage item is not active"));
        }

        if (exportRecord.status === "completed") {
            if (!itemChanged) {
                const stockDifference = nextQuantity - exportRecord.quantity;
                const newStock = storageItem.currentStock - stockDifference;
                if (newStock < 0) {
                    return next(createHttpError(400,
                        `Insufficient stock available. Current stock: ${storageItem.currentStock}${storageItem.unit}, Cannot export: ${nextQuantity}${storageItem.unit}`
                    ));
                }
                if (stockDifference !== 0) {
                    storageItem.currentStock = newStock;
                    await storageItem.save();
                }
            } else if (nextItem.currentStock < nextQuantity) {
                return next(createHttpError(400,
                    `Insufficient stock available. Current stock: ${nextItem.currentStock}${nextItem.unit}, Required: ${nextQuantity}${nextItem.unit}`
                ));
            } else {
                storageItem.currentStock += exportRecord.quantity;
                nextItem.currentStock -= nextQuantity;
                await storageItem.save();
                await nextItem.save();
            }
        } else if (nextItem.currentStock < nextQuantity) {
            return next(createHttpError(400,
                `Insufficient stock available. Current stock: ${nextItem.currentStock}${nextItem.unit}, Required: ${nextQuantity}${nextItem.unit}`
            ));
        }

        exportRecord.quantity = nextQuantity;
        exportRecord.storageItemId = nextItem._id;
        exportRecord.unit = nextItem.unit;
        exportRecord.reason = nextReason;
        exportRecord.destinationStore = nextDestinationId;
        exportRecord.destinationStoreName = nextDestinationName;
        exportRecord.exportDate = nextExportDate;
        if (notes !== undefined) {
            exportRecord.notes = notes ? String(notes).trim() : undefined;
        }

        if (status === "completed" && exportRecord.status === "pending") {
            if (nextItem.currentStock < nextQuantity) {
                return next(createHttpError(400,
                    `Insufficient stock available. Current stock: ${nextItem.currentStock}${nextItem.unit}, Required: ${nextQuantity}${nextItem.unit}`
                ));
            }
            nextItem.currentStock -= nextQuantity;
            await nextItem.save();
            exportRecord.status = "completed";
        } else if (status && status !== exportRecord.status) {
            exportRecord.status = status;
        }

        await exportRecord.save();

        await exportRecord.populate([
            { path: "storageItemId", select: "name code unit currentStock" },
            { path: "exportedBy.userId", select: "name" }
        ]);

        res.status(200).json({
            success: true,
            message: "Export updated successfully!",
            data: exportRecord
        });
    } catch (error) {
        next(error);
    }
};

// Cancel export record
const cancelStorageExport = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(400, "Invalid export ID"));
        }

        const exportRecord = await StorageExport.findOne({ _id: id, store: req.store._id });
        if (!exportRecord) {
            return next(createHttpError(404, "Export record not found"));
        }

        if (exportRecord.status === 'cancelled') {
            return next(createHttpError(400, "Export is already cancelled"));
        }

        const storageItem = await StorageItem.findById(exportRecord.storageItemId);
        if (!storageItem) {
            return next(createHttpError(404, "Storage item not found"));
        }

        // Reverse stock changes if export was completed
        if (exportRecord.status === 'completed') {
            storageItem.currentStock += exportRecord.quantity;
            await storageItem.save();
        }

        exportRecord.status = 'cancelled';
        await exportRecord.save();

        res.status(200).json({
            success: true,
            message: "Export cancelled successfully!",
            data: exportRecord
        });
    } catch (error) {
        next(error);
    }
};

export {
    createStorageExport,
    getStorageExports,
    getStorageExportById,
    updateStorageExport,
    cancelStorageExport
};