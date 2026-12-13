import mongoose from "mongoose";

export const TRAINING_CHECKLIST_TYPES = ["day", "self"] as const;
export type TrainingChecklistType = (typeof TRAINING_CHECKLIST_TYPES)[number];

const trainingChecklistSchema = new mongoose.Schema({
    store: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Store",
        required: true
    },
    type: {
        type: String,
        enum: TRAINING_CHECKLIST_TYPES,
        required: true
    },
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }
}, { timestamps: true });

trainingChecklistSchema.index({ store: 1, type: 1 }, { unique: true });

export default mongoose.model("TrainingChecklist", trainingChecklistSchema);
