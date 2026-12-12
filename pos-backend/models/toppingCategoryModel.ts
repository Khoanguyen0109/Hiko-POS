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
    },
    { timestamps: true }
);

toppingCategorySchema.index({ name: 1 });

export default mongoose.model("ToppingCategory", toppingCategorySchema);
