const { withGradleProperties } = require('expo/config-plugins');

module.exports = (config) =>
  withGradleProperties(config, (config) => {
    // WorkManager creates Room's WorkDatabase during Android provider startup.
    // Keep release classes intact so Room can instantiate its generated implementation.
    const properties = {
      'android.kotlinVersion': '2.3.0',
      'android.enableMinifyInReleaseBuilds': 'false',
      'android.enableShrinkResourcesInReleaseBuilds': 'false',
    };
    config.modResults = config.modResults.filter(
      (entry) => entry.type !== 'property' || !Object.hasOwn(properties, entry.key),
    );
    for (const [key, value] of Object.entries(properties)) {
      config.modResults.push({ type: 'property', key, value });
    }
    return config;
  });
