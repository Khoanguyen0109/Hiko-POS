import mongoose from "mongoose";
import config from "./config.js";

const connectDB = async () => {
    try {
        const conn = await mongoose.connect(config.databaseURI);
        console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
        if (process.env.NODE_ENV !== "test") {
            try {
                const { migrateToppingsPerStore } = await import("../seeds/migrateToppingsPerStore.js");
                await migrateToppingsPerStore({ execute: true });
            } catch (migrationError: unknown) {
                const migrationMessage = migrationError instanceof Error ? migrationError.message : String(migrationError);
                console.log(`Topping store migration skipped: ${migrationMessage}`);
            }
        }
    } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : String(error);
        console.log(`❌ Database connection failed: ${msg}`);
        process.exit();
    }
}

export default connectDB;