const { defineConfig } = require('@playwright/test');

const baseURL = 'http://127.0.0.1:4173';
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;

module.exports = defineConfig({
  testDir: './browser-tests',
  use: {
    baseURL,
    browserName: 'chromium',
    launchOptions: { executablePath },
  },
  webServer: {
    command: 'npm run build && python3 -m http.server 4173 --bind 127.0.0.1 --directory _site',
    url: baseURL,
    timeout: 120000,
    stderr: 'ignore',
  },
});
