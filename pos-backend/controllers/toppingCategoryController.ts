import type { NextFunction, Request, Response } from "express";
import {
    createToppingCategory,
    deleteToppingCategory,
    listToppingCategories,
    renameToppingCategory,
} from "../services/toppingCategoryService.js";

const readName = (body: unknown): unknown => {
    if (typeof body === "object" && body !== null && "name" in body) {
        return (body as { name?: unknown }).name;
    }
    return undefined;
};

const readId = (params: Request["params"]): string => {
    const id = params.id;
    return typeof id === "string" ? id : "";
};

const getToppingCategories = async (_req: Request, res: Response, next: NextFunction) => {
    try {
        const categories = await listToppingCategories();
        res.status(200).json({ success: true, data: categories });
    } catch (error: unknown) {
        next(error);
    }
};

const addToppingCategory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const category = await createToppingCategory(readName(req.body));
        res.status(201).json({
            success: true,
            message: "Topping category created",
            data: category,
        });
    } catch (error: unknown) {
        next(error);
    }
};

const updateToppingCategory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const category = await renameToppingCategory(readId(req.params), readName(req.body));
        res.status(200).json({
            success: true,
            message: "Topping category updated",
            data: category,
        });
    } catch (error: unknown) {
        next(error);
    }
};

const removeToppingCategory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        await deleteToppingCategory(readId(req.params));
        res.status(200).json({
            success: true,
            message: "Topping category deleted",
        });
    } catch (error: unknown) {
        next(error);
    }
};

export {
    getToppingCategories,
    addToppingCategory,
    updateToppingCategory,
    removeToppingCategory,
};
