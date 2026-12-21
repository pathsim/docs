import { defineConfig } from '@playwright/test';

const origin = 'http://127.0.0.1:5196';

export default defineConfig({
	testDir: './tests/browser',
	workers: 1,
	use: { baseURL: origin, channel: process.env.PLAYWRIGHT_CHANNEL },
	webServer: {
		command: 'npm run preview -- --host 127.0.0.1 --port 5196 --strictPort',
		url: origin
	}
});
