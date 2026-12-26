const assert = require('node:assert/strict');
const config = require('../app.json').expo;
const expand = require('../app.config.js');
const resolved = expand({ config });
assert.equal(resolved.name, 'Test Museum');
assert.equal(resolved.android.package, 'ru.muzeirossii.app.lab');
assert.equal(resolved.ios.bundleIdentifier, 'ru.muzeirossii.app.lab');
assert.equal(resolved.scheme, 'muzei-lab');
assert.match(resolved.runtimeVersion, /^lab-native-/);
if (process.env.LAB_EXPO_PROJECT_ID?.trim() && process.env.LAB_OTA_ENABLED==='true') {
  assert.equal(resolved.updates.enabled, true);
  assert.equal(resolved.updates.requestHeaders['expo-channel-name'], 'lab');
  assert.equal(resolved.updates.url, 'https://u.expo.dev/' + process.env.LAB_EXPO_PROJECT_ID.trim());
} else {
  assert.equal(resolved.updates.enabled, false);
}
console.log('Lab: идентификатор, схема, runtime и канал изолированы.');
