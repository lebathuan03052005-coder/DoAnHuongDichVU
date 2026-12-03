// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // backend là Node thuần, không phải code app (chạy bằng `node`, không qua Metro).
    ignores: ['dist/*', 'backend/**'],
  },
]);
