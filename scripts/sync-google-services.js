#!/usr/bin/env node

// Keeps android/app/google-services.json in sync with the root
// google-services.json (the single source of truth for the Firebase
// project). Runs automatically before every EAS build so the two files
// can never drift apart again, which previously left Android builds
// pointing at the QA Firebase project while the rest of the app used
// production.

const fs = require("fs");
const path = require("path");

const source = path.join(__dirname, "..", "google-services.json");
const destination = path.join(
  __dirname,
  "..",
  "android",
  "app",
  "google-services.json",
);

if (!fs.existsSync(source)) {
  console.error(`[sync-google-services] source file not found: ${source}`);
  process.exit(1);
}

fs.copyFileSync(source, destination);
console.log(
  `[sync-google-services] copied ${source} -> ${destination}`,
);
