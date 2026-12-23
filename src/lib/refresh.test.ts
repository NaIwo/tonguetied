import { afterEach, expect, test, vi } from 'vitest';
import { invalidateAll } from '$app/navigation';
import { refresh } from './refresh.ts';

vi.mock('$app/navigation', () => ({ invalidateAll: vi.fn() }));

afterEach(() => {
	vi.unstubAllGlobals();
	vi.clearAllMocks();
});

test('loads the page again when the app can be reached', async () => {
	vi.stubGlobal('fetch', async () => new Response('ok'));
	await refresh();
	expect(invalidateAll).toHaveBeenCalledOnce();
});

test.each([
	['without a connection', () => Promise.reject(new TypeError('Failed to fetch'))],
	['while the app is starting', async () => new Response('', { status: 502 })]
])('leaves the page as it is %s', async (_, answer) => {
	vi.stubGlobal('fetch', answer);
	await expect(refresh()).rejects.toThrow();
	expect(invalidateAll).not.toHaveBeenCalled();
});
