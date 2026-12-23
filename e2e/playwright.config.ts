// Runs the app the way phones show it. See the `phone` service in compose.dev.yaml.
import { defineConfig, devices } from '@playwright/test';

const PHONES = {
	iphone: devices['iPhone 15'],
	'iphone-se': { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } },
	android: devices['Pixel 7']
};
const VOICE_PORT = 3100;
const NATURAL_PORT = 3101;
const AZURE_PORT = 3102;
/** Each phone has a server of its own, as one address can only sign up so many times. */
const phones = Object.entries(PHONES).map(([name, device], index) => ({
	name,
	device,
	port: 3000 + index
}));

export default defineConfig({
	testDir: '.',
	outputDir: '/tmp/phone',
	fullyParallel: true,
	workers: 3,
	timeout: 120_000,
	// Three browsers and three servers can keep a computer busy.
	expect: { timeout: 15_000 },
	reporter: 'list',
	projects: phones.map(({ name, device, port }) => ({
		name,
		use: { ...device, baseURL: `http://localhost:${port}` }
	})),
	webServer: [
		{
			command: `node src/test/fake-voice.ts ${VOICE_PORT}`,
			cwd: '..',
			url: `http://localhost:${VOICE_PORT}/health`
		},
		{
			command: `node src/test/fake-elevenlabs.ts ${NATURAL_PORT}`,
			cwd: '..',
			port: NATURAL_PORT
		},
		{
			command: `node src/test/fake-azure.ts ${AZURE_PORT}`,
			cwd: '..',
			port: AZURE_PORT
		},
		...phones.map(({ port }) => ({
			command: 'node build',
			cwd: '..',
			url: `http://localhost:${port}/health`,
			env: {
				PORT: String(port),
				ORIGIN: `http://localhost:${port}`,
				ADDRESS_HEADER: 'x-forwarded-for',
				CLAUDE_BIN: '/app/src/test/fake-claude.ts',
				VOICE_URL: `http://localhost:${VOICE_PORT}`,
				ELEVENLABS_URL: `http://127.0.0.1:${NATURAL_PORT}`,
				AZURE_SPEECH_URL: `http://127.0.0.1:${AZURE_PORT}`,
				TONGUETIED_SECRET: 'only for tests, and long enough to count'
			}
		}))
	]
});
