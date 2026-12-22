// Runs the app the way phones show it. See the `phone` service in compose.dev.yaml.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	testDir: '.',
	outputDir: '/tmp/phone',
	fullyParallel: true,
	workers: 3,
	timeout: 30_000,
	reporter: 'list',
	use: { baseURL: 'http://localhost:3000' },
	projects: [
		{ name: 'iphone', use: devices['iPhone 15'] },
		{ name: 'iphone-se', use: { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } } },
		{ name: 'android', use: devices['Pixel 7'] }
	],
	webServer: {
		command: 'node build',
		cwd: '..',
		url: 'http://localhost:3000/health',
		env: { ORIGIN: 'http://localhost:3000', CLAUDE_BIN: '/app/src/test/fake-claude.ts' }
	}
});
