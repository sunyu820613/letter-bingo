import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: './tests', testMatch: /.*\.e2e\.ts/, workers: 1, use: { baseURL: 'http://127.0.0.1:4173', screenshot: 'only-on-failure' }, webServer: { command: 'npm run dev -- --host 127.0.0.1 --port 4173', port: 4173, reuseExistingServer: true } });
