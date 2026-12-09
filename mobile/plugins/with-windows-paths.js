const { withGradleProperties } = require("expo/config-plugins");
module.exports = function withWindowsPaths(config) {
  if (process.platform !== "win32") return config;
  return withGradleProperties(config, (config) => {
    // Keep generated object names hashed below Windows MAX_PATH without changing host policy.
    const key = "expo.android.cmakeObjectPathMax";
    config.modResults = config.modResults.filter(
      (entry) => entry.type !== "property" || entry.key !== key,
    );
    config.modResults.push({ type: "property", key, value: "240" });
    return config;
  });
};
