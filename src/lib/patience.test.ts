import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { patient } from './patience.ts';

const HERE = 'https://app.test/reading/1?page=2';
const DATA = 'https://app.test/reading/1/__data.json?page=2&x-sveltekit-invalidated=101';
const lost = () => Promise.reject(new TypeError('Failed to fetch'));
const network = vi.fn<typeof fetch>();
const load = patient(network, () => HERE);

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
	vi.useRealTimers();
	network.mockReset();
});

test('the page somebody is on waits for the connection', async () => {
	const half = new ReadableStream({ pull: (controller) => controller.error(new TypeError('network error')) });
	network
		.mockImplementationOnce(lost)
		.mockResolvedValueOnce(new Response(half))
		.mockResolvedValueOnce(new Response('', { status: 502 }))
		.mockResolvedValueOnce(new Response('data', { headers: { 'x-sveltekit-version': '7' } }));
	const loading = load(DATA, {});
	await vi.advanceTimersByTimeAsync(10_000);
	const response = await loading;
	expect(await response.text()).toBe('data');
	expect(response.headers.get('x-sveltekit-version')).toBe('7');
	expect(network).toHaveBeenCalledTimes(4);
});

test('an error of the app is told at once', async () => {
	network.mockResolvedValueOnce(new Response('{}', { status: 500 }));
	expect((await load(DATA, {})).status).toBe(500);
});

test.each([
	['another page', 'https://app.test/reading/2/__data.json?page=2&x-sveltekit-invalidated=101'],
	['another page of the text', 'https://app.test/reading/1/__data.json?page=3&x-sveltekit-invalidated=101'],
	['a form', '?/look'],
	['the progress of a job', '/reading/1/events']
])('%s fails as always', async (_, address) => {
	network.mockImplementation(lost);
	await expect(load(address, {})).rejects.toThrow(TypeError);
	expect(network).toHaveBeenCalledOnce();
});
