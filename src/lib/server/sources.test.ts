import { expect, it } from 'vitest';
import { sourcesOf } from './sources.ts';

const search = (...pages: unknown[]) => ({ results: [{ content: pages }, 'A summary'] });
const page = (url: unknown, title: unknown = '') => ({ url, title });

it('begins with the pages that are about what the answer says', () => {
	const found = search(
		page('https://a.org/', 'Women’s football'),
		page('https://b.org/', 'Dara wins Eurovision'),
		page('https://c.org/', 'Eurovision')
	);
	expect(sourcesOf([found], 'Eurovision: **Dara** won.')).toEqual([
		'https://b.org/',
		'https://c.org/',
		'https://a.org/'
	]);
});

it('names three at most, and a site once, with or without www', () => {
	const pages = ['https://www.a.org/1', 'https://a.org/2', 'https://b.org/', 'https://c.org/', 'https://d.org/'];
	expect(sourcesOf([search(...pages.map((url) => page(url)))], '')).toEqual([
		'https://www.a.org/1',
		'https://b.org/',
		'https://c.org/'
	]);
});

it('makes nothing of an answer that looks different', () => {
	const odd = [undefined, null, 'x', {}, { results: 'x' }, { results: [null, 'x', { content: [null, {}] }] }];
	const unsafe = search(page(1), page('nowhere'), page('http://a.org/', 2), page('javascript:alert(1)'));
	expect(sourcesOf([...odd, unsafe], 'x')).toEqual([]);
});
