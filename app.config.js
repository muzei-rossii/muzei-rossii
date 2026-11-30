// Добавляет к app.json адрес веб-версии на GitHub Pages (например /muzei-rossii).
// Для APK не влияет ни на что.
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});
