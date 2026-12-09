const { withAppBuildGradle } = require("expo/config-plugins");
module.exports = function withInternalSigning(config) {
  return withAppBuildGradle(config, (config) => {
    if (!process.env.HAMID_SIGNING_STORE) return config;
    const marker = "signingConfigs {";
    if (!config.modResults.contents.includes(marker))
      throw Error("Unsupported Android signing template.");
    config.modResults.contents = config.modResults.contents
      .replace(
        marker,
        `${marker}
        hamidInternal {
            storeFile file(System.getenv('HAMID_SIGNING_STORE'))
            storePassword System.getenv('HAMID_SIGNING_PASSWORD')
            keyAlias System.getenv('HAMID_SIGNING_ALIAS')
            keyPassword System.getenv('HAMID_SIGNING_PASSWORD')
        }`,
      )
      .replaceAll(
        "signingConfig signingConfigs.debug",
        "signingConfig signingConfigs.hamidInternal",
      );
    return config;
  });
};
