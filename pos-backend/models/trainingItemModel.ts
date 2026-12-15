import mongoose from "mongoose";
import { TRAINING_CHECKLIST_TYPES } from "./trainingChecklistModel.js";

const trainingItemSchema = new mongoose.Schema({
    store: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Store",
        required: true
    },
    checklist: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "TrainingChecklist",
        required: true
    },
    type: {
        type: String,
        enum: TRAINING_CHECKLIST_TYPES,
        required: true
    },
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 200
    },
    detail: {
        type: String,
        trim: true,
        default: "",
        maxlength: 2000
    },
    sortOrder: {
        type: Number,
        default: 0
    },
    dayNumber: {
        type: Number,
        min: 1,
        default: null,
        required: function (this: { type?: string; parent?: unknown }) {
            return this.type === "day" && !this.parent;
        },
        validate: {
            validator: function (this: { type?: string }, value: number | null | undefined) {
                if (value === null || value === undefined) {
                    return true;
                }
                return this.type === "day" && Number.isInteger(value);
            },
            message: "dayNumber must be a whole number on day items and empty on self-learning items"
        }
    },
    parent: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "TrainingItem",
        default: null
    }
}, { timestamps: true });

trainingItemSchema.index({ checklist: 1, dayNumber: 1, sortOrder: 1 });
trainingItemSchema.index({ parent: 1, sortOrder: 1 });

export default mongoose.model("TrainingItem", trainingItemSchema);
