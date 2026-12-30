const { withGradleProperties } = require('expo/config-plugins');

module.exports = config => withGradleProperties(config, config => {
  const key = 'android.kotlinVersion';
  config.modResults = config.modResults.filter(entry => entry.key !== key);
  config.modResults.push({ type: 'property', key, value: '2.3.0' });
  return config;
});
