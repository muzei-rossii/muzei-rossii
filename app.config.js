const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { withAndroidManifest } = require('expo/config-plugins');

// Стабильная версия native-слоя: изменения зависимостей/конфигурации
// создают другой runtime, обычные правки экранов — нет.
function runtimeVersion() {
  const hash = crypto.createHash('sha256');
  for (const file of ['package-lock.json', 'app.json', 'app.config.js']) {
    hash.update(fs.readFileSync(path.join(__dirname, file)));
  }
  return 'lab-native-' + hash.digest('hex').slice(0, 24);
}

module.exports = ({ config }) => {
  const projectId = process.env.LAB_EXPO_PROJECT_ID?.trim();
  const contentUrl=process.env.LAB_MUZEI_CONTENT_URL?.trim();
  const siteUrl=process.env.LAB_MUZEI_SITE_URL?.trim();
  for(const url of [contentUrl,siteUrl]) if(url&&!/^https:\/\/[^\s]+$/.test(url))throw new Error('Для тестового сервера нужен HTTPS.');
  // Не разрешаем использовать основной проект Expo в лаборатории.
  const productionId = process.env.EXPO_PROJECT_ID?.trim() || '969ebbd4-9d2d-4097-b1db-54baa493cf22';
  if (projectId && (projectId === productionId || projectId === '969ebbd4-9d2d-4097-b1db-54baa493cf22')) {
    throw new Error('Для Lab необходим отдельный Expo-проект.');
  }
  if (projectId && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(projectId)) {
    throw new Error('LAB_EXPO_PROJECT_ID должен быть UUID проекта Expo');
  }
  const versionCode = Number(process.env.MUZEI_ANDROID_VERSION_CODE);
  return withAndroidManifest({
    ...config,
    owner: 'romans-best-team',
    android: {
      ...config.android,
      ...(Number.isInteger(versionCode) && versionCode > 0 ? { versionCode } : {}),
    },
    runtimeVersion: runtimeVersion(),
    // Until a separate authenticated distribution and signing policy exists, OTA remains disabled.
    updates: projectId && process.env.LAB_OTA_ENABLED === 'true' ? {
      enabled: true,
      url: `https://u.expo.dev/${projectId}`,
      requestHeaders: { 'expo-channel-name': 'lab' },
      checkAutomatically: 'ON_LOAD',
      fallbackToCacheTimeout: 0,
    } : { enabled: false },
    extra: {
      ...config.extra,
      ...(projectId ? { eas: { projectId } } : {}),
      contentUrl: contentUrl || '',
      siteUrl: siteUrl || '',
    },
    experiments: {
      ...config.experiments,
      ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
    },
  }, config => {
    const application = config.modResults.manifest.application?.[0];
    if (!application) throw new Error('Android manifest application is missing');
    application.$ = { ...application.$, 'android:allowBackup': 'false', 'android:usesCleartextTraffic': 'false' };
    return config;
  });
};
