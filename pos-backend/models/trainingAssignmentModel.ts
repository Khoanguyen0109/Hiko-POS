import mongoose from "mongoose";
import { DATE_STRING_PATTERN } from "../utils/trainingSchedule.js";

const trainingAssignmentSchema = new mongoose.Schema({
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
    startDate: {
        type: String,
        default: null,
        validate: {
            validator: (value: string | null | undefined) =>
                value === null || value === undefined || DATE_STRING_PATTERN.test(value),
            message: "startDate must be YYYY-MM-DD"
        }
    },
    buddies: {
        type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
        default: []
    },
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }
}, { timestamps: true });

trainingAssignmentSchema.index({ store: 1, user: 1 }, { unique: true });
trainingAssignmentSchema.index({ store: 1, buddies: 1 });

export default mongoose.model("TrainingAssignment", trainingAssignmentSchema);
