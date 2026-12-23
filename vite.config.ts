import { fileURLToPath } from 'node:url';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			csp: {
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					'style-src': ['self'],
					// Svelte renders a few style attributes itself (e.g. the route announcer).
					'style-src-attr': ['unsafe-inline'],
					'img-src': ['self', 'data:'],
					// What somebody has just recorded, to hear themselves.
					'media-src': ['self', 'blob:'],
					'font-src': ['self'],
					'connect-src': ['self'],
					'object-src': ['none'],
					'base-uri': ['none'],
					'form-action': ['self'],
					'frame-ancestors': ['none']
				}
			}
		})
	],
	// Inlined fonts would be data: URLs, which the CSP blocks.
	build: { assetsInlineLimit: 0 },
	test: {
		include: ['{src,voice}/**/*.test.ts'],
		environment: 'node',
		env: { CLAUDE_BIN: fileURLToPath(new URL('src/test/fake-claude.ts', import.meta.url)) },
		// The styles of the flashcards are a part of what goes to Anki.
		css: true,
		// The database tests share one database.
		fileParallelism: false,
		// Each says itself how long what it waits for may take. This is only for what never ends.
		testTimeout: 30_000
	}
});
