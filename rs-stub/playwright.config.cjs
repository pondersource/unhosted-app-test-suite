const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  forbidOnly: !!process.env.CI,
  use: { baseURL: 'http://127.0.0.1:8120' },
  webServer: [
    { command: 'node tests/pages.cjs', url: 'http://127.0.0.1:8120' },
    { command: 'node kit/storage-server.cjs 8121', url: 'http://127.0.0.1:8121' },
  ],
});
