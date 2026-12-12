import mongoose from "mongoose";

const toppingCategorySchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 50,
        },
        nameKey: {
            type: String,
            required: true,
            unique: true,
        },
        sortOrder: {
            type: Number,
            default: 0,
        },
    },
    { timestamps: true }
);

toppingCategorySchema.index({ sortOrder: 1, name: 1 });

export default mongoose.model("ToppingCategory", toppingCategorySchema);
