const fs = require('node:fs');
const path = require('node:path');

const gradle = path.resolve('android/app/build.gradle');
let text = fs.readFileSync(gradle, 'utf8');
if (!process.env.ANDROID_KEYSTORE_PATH || !process.env.ANDROID_KEYSTORE_PASSWORD || !process.env.ANDROID_KEY_ALIAS || !process.env.ANDROID_KEY_PASSWORD) {
  throw new Error('Не настроена постоянная подпись Android');
}
if (!/signingConfigs\s*\{/.test(text)) throw new Error('Не найден раздел signingConfigs');
text = text.replace(/signingConfigs\s*\{/, `signingConfigs {
        release {
            storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
        }`);
const release = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/;
if (!release.test(text)) throw new Error('Не найдена стандартная подпись release, проверьте сгенерированный Gradle');
text = text.replace(release, '$1signingConfig signingConfigs.release');
fs.writeFileSync(gradle, text);
