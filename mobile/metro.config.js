/* eslint-disable @typescript-eslint/no-require-imports -- Metro reads this file as CommonJS */
// Metro configuration. The app's engines live in ../packages and are shared
// with the web app, so Metro has to see that folder as well as this one.
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);
config.watchFolders = [path.resolve(__dirname, "../packages"), path.resolve(__dirname, "../config")];
// Expo's on-demand file system only looks inside this project, which hides ../packages, and this
// repository is not an npm workspace. It is switched off in app.json (experiments.onDemandFilesystem)
// so that the folders above are crawled in full.

module.exports = config;
