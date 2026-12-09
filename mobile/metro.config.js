const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");
const config = getDefaultConfig(__dirname);
config.watchFolders = [path.resolve(__dirname, "..")];
config.resolver.blockList = [
  /[\\/](\.tools|\.next|artifacts|\.git)[\\/]/,
  /[\\/]mobile[\\/](android|ios|dist|builds)[\\/]/,
];
config.maxWorkers = 2;
config.resolver.nodeModulesPaths = [
  path.resolve(__dirname, "node_modules"),
  path.resolve(__dirname, "../node_modules"),
];
config.resolver.extraNodeModules = {
  react: path.resolve(__dirname, "node_modules/react"),
  "react-native": path.resolve(__dirname, "node_modules/react-native"),
};
module.exports = config;
