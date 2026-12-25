import { beforeEach, describe, expect, it } from "@jest/globals";
import express from "express";
import mongoose from "mongoose";
import request from "supertest";
import { updateStorageExport } from "../controllers/storageExportController.js";
import globalErrorHandler from "../middlewares/globalErrorHandler.js";
import StorageExport from "../models/storageExportModel.js";
import StorageItem from "../models/storageItemModel.js";
import Store from "../models/storeModel.js";

const app = express();
app.use(express.json());

let testStoreId: mongoose.Types.ObjectId;

app.use((req, _res, next) => {
    req.user = { _id: new mongoose.Types.ObjectId(), name: "Tester" };
    req.store = { _id: testStoreId };
    next();
});
app.put("/api/storage/export/:id", updateStorageExport);
app.use(globalErrorHandler);

async function makeItem(storeId: mongoose.Types.ObjectId, name: string, code: string, stock: number) {
    return StorageItem.create({
        store: storeId,
        name,
        code,
        unit: "ml",
        currentStock: stock,
    });
}

describe("PUT /api/storage/export/:id", () => {
    beforeEach(async () => {
        const store = await Store.create({
            name: "Export Store",
            code: `EX${Date.now()}`,
            isActive: true,
        });
        testStoreId = store._id;
    });

    it("updates item, quantity, and export date on a completed export and moves stock", async () => {
        const milk = await makeItem(testStoreId, "Milk", "MILK", 10);
        const sugar = await makeItem(testStoreId, "Sugar", "SUGAR", 20);
        const record = await StorageExport.create({
            store: testStoreId,
            exportNumber: `EXP-${Date.now()}`,
            storageItemId: milk._id,
            quantity: 4,
            unit: "ml",
            reason: "production",
            status: "completed",
            exportDate: new Date("2026-01-01T05:00:00.000Z"),
        });

        const res = await request(app)
            .put(`/api/storage/export/${record._id}`)
            .send({
                storageItemId: String(sugar._id),
                quantity: 6,
                reason: "production",
                exportDate: "2026-01-15T05:00:00.000Z",
            });

        expect(res.status).toBe(200);
        expect(res.body.data.quantity).toBe(6);
        expect(String(res.body.data.storageItemId._id || res.body.data.storageItemId)).toBe(String(sugar._id));
        expect(new Date(res.body.data.exportDate).toISOString()).toBe("2026-01-15T05:00:00.000Z");

        const milkAfter = await StorageItem.findById(milk._id);
        const sugarAfter = await StorageItem.findById(sugar._id);
        expect(milkAfter?.currentStock).toBe(14);
        expect(sugarAfter?.currentStock).toBe(14);
    });

    it("adjusts stock on the same item when only the quantity changes", async () => {
        const milk = await makeItem(testStoreId, "Milk", "MILK2", 10);
        const record = await StorageExport.create({
            store: testStoreId,
            exportNumber: `EXP-Q-${Date.now()}`,
            storageItemId: milk._id,
            quantity: 4,
            unit: "ml",
            reason: "production",
            status: "completed",
        });

        const res = await request(app)
            .put(`/api/storage/export/${record._id}`)
            .send({ quantity: 7, storageItemId: String(milk._id), reason: "production" });

        expect(res.status).toBe(200);
        const milkAfter = await StorageItem.findById(milk._id);
        expect(milkAfter?.currentStock).toBe(7);
    });

    it("rejects a quantity the new item cannot cover and leaves stock unchanged", async () => {
        const milk = await makeItem(testStoreId, "Milk", "MILK3", 5);
        const sugar = await makeItem(testStoreId, "Sugar", "SUGAR3", 2);
        const record = await StorageExport.create({
            store: testStoreId,
            exportNumber: `EXP-N-${Date.now()}`,
            storageItemId: milk._id,
            quantity: 1,
            unit: "ml",
            reason: "production",
            status: "completed",
        });

        const res = await request(app)
            .put(`/api/storage/export/${record._id}`)
            .send({ storageItemId: String(sugar._id), quantity: 5, reason: "production" });

        expect(res.status).toBe(400);
        expect(res.body.message).toContain("Insufficient");
        const milkAfter = await StorageItem.findById(milk._id);
        const sugarAfter = await StorageItem.findById(sugar._id);
        const saved = await StorageExport.findById(record._id);
        expect(milkAfter?.currentStock).toBe(5);
        expect(sugarAfter?.currentStock).toBe(2);
        expect(saved?.quantity).toBe(1);
    });

    it("clears the destination store when the reason is no longer to another store", async () => {
        const other = await Store.create({
            name: "Other Store",
            code: `OT${Date.now()}`,
            isActive: true,
        });
        const milk = await makeItem(testStoreId, "Milk", "MILK5", 8);
        const record = await StorageExport.create({
            store: testStoreId,
            exportNumber: `EXP-D-${Date.now()}`,
            storageItemId: milk._id,
            quantity: 2,
            unit: "ml",
            reason: "to_store",
            destinationStore: other._id,
            destinationStoreName: other.name,
            status: "completed",
        });

        const res = await request(app)
            .put(`/api/storage/export/${record._id}`)
            .send({ quantity: 2, storageItemId: String(milk._id), reason: "production" });

        expect(res.status).toBe(200);
        const saved = await StorageExport.findById(record._id);
        expect(saved?.reason).toBe("production");
        expect(saved?.destinationStore).toBeFalsy();
        expect(saved?.destinationStoreName).toBeFalsy();
    });

    it("accepts damaged as an export reason without changing stock", async () => {
        const milk = await makeItem(testStoreId, "Milk", "MILK6", 8);
        const record = await StorageExport.create({
            store: testStoreId,
            exportNumber: `EXP-DMG-${Date.now()}`,
            storageItemId: milk._id,
            quantity: 2,
            unit: "ml",
            reason: "production",
            status: "completed",
        });

        const res = await request(app)
            .put(`/api/storage/export/${record._id}`)
            .send({ quantity: 2, storageItemId: String(milk._id), reason: "damaged" });

        expect(res.status).toBe(200);
        expect(res.body.data.reason).toBe("damaged");
        const milkAfter = await StorageItem.findById(milk._id);
        expect(milkAfter?.currentStock).toBe(8);
    });

    it("rejects edits to a cancelled export", async () => {
        const milk = await makeItem(testStoreId, "Milk", "MILK4", 5);
        const record = await StorageExport.create({
            store: testStoreId,
            exportNumber: `EXP-C-${Date.now()}`,
            storageItemId: milk._id,
            quantity: 1,
            unit: "ml",
            reason: "production",
            status: "cancelled",
        });

        const res = await request(app)
            .put(`/api/storage/export/${record._id}`)
            .send({ quantity: 2, reason: "production" });

        expect(res.status).toBe(400);
        const milkAfter = await StorageItem.findById(milk._id);
        expect(milkAfter?.currentStock).toBe(5);
    });
});
