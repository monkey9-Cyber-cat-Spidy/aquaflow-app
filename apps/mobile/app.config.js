const fs = require("node:fs");
const config = require("./app.json");

// FCM needs google-services.json in the native build. It is gitignored, so on EAS it comes from the
// GOOGLE_SERVICES_JSON file variable (eas env:create --type file); locally the file next to this one is used.
const googleServices = process.env.GOOGLE_SERVICES_JSON || "./google-services.json";
if (process.env.GOOGLE_SERVICES_JSON || fs.existsSync(googleServices)) {
  config.expo.android.googleServicesFile = googleServices;
}

module.exports = config;
