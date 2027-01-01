// Read-only script to inspect existing MongoDB Atlas databases and schemas
// Does NOT modify, delete, or insert any records in Atlas.
// Run with: node scripts/inspectAtlasData.js
const path = require("path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config({ path: path.join(__dirname, "..", ".env") });

function summarizeDocument(doc) {
  const summary = {};
  const entries = Object.entries(doc);

  for (let i = 0; i < entries.length; i++) {
    const key = entries[i][0];
    const value = entries[i][1];

    if (key === "password") {
      const str = String(value || "");
      summary[key] = {
        type: typeof value,
        isBcryptHash: /^\$2[aby]\$\d{2}\$/.test(str),
        length: str.length
      };
    } else if (value instanceof Date) {
      summary[key] = { type: "Date", value: value.toISOString() };
    } else if (value && value.constructor && value.constructor.name === "ObjectId") {
      summary[key] = { type: "ObjectId", value: value.toString() };
    } else {
      summary[key] = { type: typeof value, value: value };
    }
  }
  return summary;
}

async function inspectAtlasData() {
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!mongoUri) {
    console.error("MONGODB_URI is missing in backend/.env");
    process.exit(1);
  }

  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
    const client = mongoose.connection.getClient();

    const targetDatabases = ["smart_employee_db", "SQLite"];
    for (let i = 0; i < targetDatabases.length; i++) {
      const dbName = targetDatabases[i];
      const db = client.db(dbName);
      const collections = await db.listCollections().toArray();

      console.log(`\n=== MongoDB Database: ${dbName} ===`);
      if (collections.length === 0) {
        console.log("  (no collections found)");
        continue;
      }

      for (let j = 0; j < collections.length; j++) {
        const colName = collections[j].name;
        const collection = db.collection(colName);
        const count = await collection.countDocuments();
        const sample = await collection.find().limit(1).toArray();
        const indexes = await collection.indexes();

        console.log(`\nCollection: ${colName} (${count} documents)`);
        console.log(
          "Indexes:",
          indexes.map(function (idx) {
            return { key: idx.key, unique: Boolean(idx.unique) };
          })
        );
        if (sample.length > 0) {
          console.log("Sample structure:", JSON.stringify(summarizeDocument(sample[0]), null, 2));
        }
      }
    }
  } catch (error) {
    console.error("Atlas inspection failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

inspectAtlasData();
