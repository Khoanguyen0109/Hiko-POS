/**
 * Prepare the database for staff training checklists. Safe to run repeatedly.
 *
 * What it does:
 *  1. Syncs indexes on TrainingChecklist, TrainingItem, TrainingAssignment, TrainingCheck.
 *  2. Creates an empty `day` and `self` checklist for every active store that lacks one.
 *
 * The API also creates missing checklists on first read, so this is a deploy-time
 * convenience rather than a hard requirement.
 *
 * Usage:
 *   npx tsx scripts/migrate-training.ts              # dry-run
 *   npx tsx scripts/migrate-training.ts --execute    # apply
 *   npm run migrate:training                         # dry-run
 *   npm run migrate:training:execute                 # apply
 *
 * Railway (from your machine, using the public Mongo proxy URL):
 *   MONGODB_URI='mongodb://mongo:...@shuttle.proxy.rlwy.net:PORT' \
 *     npx tsx scripts/migrate-training.ts --execute
 *
 * Or via Railway CLI (uses project env vars):
 *   railway link
 *   railway run --service <backend-service> npx tsx scripts/migrate-training.ts --execute
 */
import "dotenv/config";
import mongoose from "mongoose";
import Store from "../models/storeModel.js";
import TrainingChecklist, { TRAINING_CHECKLIST_TYPES } from "../models/trainingChecklistModel.js";
import TrainingItem from "../models/trainingItemModel.js";
import TrainingAssignment from "../models/trainingAssignmentModel.js";
import TrainingCheck from "../models/trainingCheckModel.js";

const isExecute = process.argv.includes("--execute");

const trainingModels = [TrainingChecklist, TrainingItem, TrainingAssignment, TrainingCheck];

async function describeIndexChanges(model: mongoose.Model<unknown>): Promise<string> {
  try {
    const diff = await model.diffIndexes();
    const toCreate = diff.toCreate.map((index) => JSON.stringify(index)).join(", ") || "none";
    const toDrop = diff.toDrop.join(", ") || "none";
    return `create: ${toCreate} | drop: ${toDrop}`;
  } catch {
    return "collection not created yet — all schema indexes would be created";
  }
}

async function run() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URL;
  if (!uri) {
    throw new Error("MONGODB_URI (or MONGO_URL) is not set");
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  console.log(`Database: ${mongoose.connection.name}`);
  console.log(`Mode: ${isExecute ? "EXECUTE" : "DRY-RUN"}\n`);

  console.log("--- Step 1: sync training indexes ---");
  for (const model of trainingModels) {
    const genericModel = model as unknown as mongoose.Model<unknown>;
    if (isExecute) {
      const dropped = await genericModel.syncIndexes();
      console.log(`${model.modelName}: synced${dropped.length ? ` (dropped ${dropped.join(", ")})` : ""}`);
    } else {
      console.log(`${model.modelName}: would sync (${await describeIndexChanges(genericModel)})`);
    }
  }

  console.log("\n--- Step 2: empty checklists per active store ---");
  const stores = await Store.find({ isActive: { $ne: false } }).select("_id name code").sort({ code: 1 }).lean();
  console.log(`Active stores: ${stores.length}`);

  let created = 0;
  let existing = 0;

  for (const store of stores) {
    const present = await TrainingChecklist.find({ store: store._id }).select("type").lean();
    const presentTypes = new Set(present.map((checklist) => checklist.type));
    const missingTypes = TRAINING_CHECKLIST_TYPES.filter((type) => !presentTypes.has(type));
    existing += TRAINING_CHECKLIST_TYPES.length - missingTypes.length;

    if (missingTypes.length === 0) {
      console.log(`${store.name} (${store.code}): day + self already exist`);
      continue;
    }

    console.log(`${store.name} (${store.code}): ${isExecute ? "creating" : "would create"} ${missingTypes.join(" + ")}`);
    if (isExecute) {
      for (const type of missingTypes) {
        const result = await TrainingChecklist.updateOne(
          { store: store._id, type },
          { $setOnInsert: { store: store._id, type } },
          { upsert: true }
        );
        if (result.upsertedCount > 0) {
          created += 1;
        } else {
          existing += 1;
        }
      }
    } else {
      created += missingTypes.length;
    }
  }

  console.log(`\nChecklists already present: ${existing}`);
  console.log(`${isExecute ? "Created" : "Would create"}: ${created}`);

  if (!isExecute) {
    console.log("\nRe-run with --execute to apply changes.");
  } else {
    console.log("\nMigration complete.");
  }

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
