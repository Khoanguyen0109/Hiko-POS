import type { NextFunction, Request, Response } from "express";
import createHttpError from "http-errors";
import mongoose from "mongoose";
import { resolveAnalyticsStoreScope } from "../utils/analyticsStoreScope.js";
import { computeMaterialVariance, listVarianceMovements } from "../services/varianceService.js";

export const getStorageVariance = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const storeScope = await resolveAnalyticsStoreScope(req);
        const startDate = typeof req.query.startDate === "string" ? req.query.startDate : undefined;
        const endDate = typeof req.query.endDate === "string" ? req.query.endDate : undefined;
        const data = await computeMaterialVariance({ storeScope, startDate, endDate });
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

const queryString = (value: unknown): string | undefined =>
    typeof value === "string" && value.length > 0 ? value : undefined;

export const getStorageVarianceMovements = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const storeScope = await resolveAnalyticsStoreScope(req);
        const storeId = queryString(req.query.storeId);
        const storageItemId = queryString(req.query.storageItemId);

        if (
            !storeId ||
            !storageItemId ||
            !mongoose.Types.ObjectId.isValid(storeId) ||
            !mongoose.Types.ObjectId.isValid(storageItemId)
        ) {
            throw createHttpError(400, "Valid storeId and storageItemId are required");
        }

        const allowed = storeScope.storeIds.some((id) => String(id) === storeId);
        if (!allowed) {
            throw createHttpError(403, "Store is outside the current variance scope");
        }

        const data = await listVarianceMovements({
            storeId,
            storageItemId,
            startDate: queryString(req.query.startDate),
            endDate: queryString(req.query.endDate),
        });
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};
