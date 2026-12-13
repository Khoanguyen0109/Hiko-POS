import mongoose from "mongoose";

const trainingCheckSchema = new mongoose.Schema({
    store: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Store",
        required: true
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    item: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "TrainingItem",
        required: true
    },
    checkedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },
    checkedAt: {
        type: Date,
        default: Date.now
    }
}, { timestamps: true });

trainingCheckSchema.index({ store: 1, user: 1, item: 1 }, { unique: true });

export default mongoose.model("TrainingCheck", trainingCheckSchema);
