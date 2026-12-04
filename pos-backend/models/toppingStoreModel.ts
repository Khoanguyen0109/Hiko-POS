import mongoose from "mongoose";

const toppingStoreSchema = new mongoose.Schema(
    {
        store: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Store",
            required: true,
            index: true,
        },
        topping: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Topping",
            required: true,
        },
        isAvailable: {
            type: Boolean,
            required: true,
            default: true,
        },
        price: {
            type: Number,
            min: 0,
            default: null,
        },
        cost: {
            type: Number,
            min: 0,
            default: null,
        },
    },
    { timestamps: true }
);

toppingStoreSchema.index({ store: 1, topping: 1 }, { unique: true });
toppingStoreSchema.index({ store: 1, isAvailable: 1 });

export default mongoose.model("ToppingStore", toppingStoreSchema);
