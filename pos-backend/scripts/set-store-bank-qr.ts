/**
 * Set bankQrImage for a store by code.
 * Usage: npx tsx scripts/set-store-bank-qr.ts <STORE_CODE> <IMAGE_PATH>
 * Example: npx tsx scripts/set-store-bank-qr.ts HVB /bank-qr-hvb.jpg
 */
import "dotenv/config";
import mongoose from "mongoose";
import Store from "../models/storeModel.js";

const [storeCode, imagePath] = process.argv.slice(2);

if (!storeCode || !imagePath) {
  console.error("Usage: npx tsx scripts/set-store-bank-qr.ts <STORE_CODE> <IMAGE_PATH>");
  process.exit(1);
}

async function run() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is not set");
    process.exit(1);
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });

  const code = storeCode.toUpperCase().trim();
  const store = await Store.findOneAndUpdate(
    { code },
  {
      $set: { bankQrImage: imagePath.trim() },
    },
    { new: true }
  );

  if (!store) {
    console.error(`Store not found with code: ${code}`);
    await mongoose.disconnect();
    process.exit(1);
  }

  console.log(`Updated ${store.name} (${store.code})`);
  console.log(`  bankQrImage: ${store.bankQrImage}`);

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});