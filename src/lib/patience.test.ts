import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { patient } from './patience.ts';

const HERE = 'https://app.test/reading/1?page=2';
const DATA = 'https://app.test/reading/1/__data.json?page=2&x-sveltekit-invalidated=101';
const lost = () => Promise.reject(new TypeError('Failed to fetch'));
const network = vi.fn<typeof fetch>();
let here = HERE;
const load = patient(network, () => here);

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
	vi.useRealTimers();
	here = HERE;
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

test('asking again and again does not add up, and all get the latest', async () => {
	network.mockImplementation(lost);
	const all = Promise.all(Array.from({ length: 6 }, () => load(DATA, {})));
	await vi.advanceTimersByTimeAsync(10);
	expect(network).toHaveBeenCalledTimes(6);
	await vi.advanceTimersByTimeAsync(60_000);
	expect(network.mock.calls.length).toBeLessThan(16);
	network.mockImplementation(async () => new Response('data'));
	await vi.advanceTimersByTimeAsync(31_000);
	expect(await Promise.all((await all).map((one) => one.text()))).toEqual(Array(6).fill('data'));
});

test('what is asked for later does not get what was asked for before', async () => {
	let answer = (_: Response) => {};
	network.mockReturnValueOnce(new Promise((resolve) => (answer = resolve))).mockResolvedValueOnce(new Response('new'));
	const [first, second] = [load(DATA, {}), load(DATA, {})];
	expect(await (await second).text()).toBe('new');
	answer(new Response('old'));
	expect(await (await first).text()).toBe('old');
});

test('stops once they have gone on, and starts again when they come back', async () => {
	network.mockImplementation(lost);
	const settled = vi.fn();
	void load(DATA, {}).then(settled, settled);
	await vi.advanceTimersByTimeAsync(10);
	here = 'https://app.test/words';
	await vi.advanceTimersByTimeAsync(60_000);
	expect(network).toHaveBeenCalledOnce();
	here = HERE;
	network.mockImplementation(async () => new Response('data'));
	expect(await (await load(DATA, {})).text()).toBe('data');
	expect(settled).not.toHaveBeenCalled();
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
