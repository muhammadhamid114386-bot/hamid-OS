const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");
module.exports = defineConfig([
  expoConfig,
  { ignores: ["dist/**", "android/**", "ios/**", "builds/**"] },
  { rules: { "react-hooks/set-state-in-effect": "off" } },
]);
