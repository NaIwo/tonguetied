// Texts the learner brings: a link, pasted, a text file, a PDF or photos.
import { unescape } from 'node:querystring';
import { BODY_MAX, PDF_PAGES_MAX, PHOTOS_MAX } from '../../reading.ts';
import type { ClaudeFile } from '../claude.ts';
import type { Learner } from '../learner.ts';
import { readPdfApart } from '../pdf/isolate.ts';
import { jobFinished } from '../jobs.ts';
import { TOO_MANY_REQUESTS } from '../limits.ts';
import { BUSY, holdFiles } from '../uploads.ts';
import { fetchLink, LinkError, PAGE_MAX, type LinkFailure } from '../web/fetch.ts';
import { readPageApart } from '../web/isolate.ts';
import { cleanBody, shorten, splitTitle } from './layout.ts';
import { addText, fillText, setSources } from './store.ts';
import { startCopying, textJob } from './writer.ts';

/** What Claude takes, for a photo and for a PDF. */
const PHOTO_MAX = 5 * 1024 * 1024;
const PDF_MAX = 20 * 1024 * 1024;

export type Imported = { id: string } | { problem: string };

const startsWith = (data: Uint8Array, text: string, at = 0) =>
	Buffer.from(data.subarray(at, at + text.length)).toString('latin1') === text;

/** Goes by what is in the file, as its name and type can say anything. */
function typeOf(data: Uint8Array) {
	if (startsWith(data, '%PDF-')) return 'application/pdf';
	if (startsWith(data, '\xff\xd8\xff')) return 'image/jpeg';
	if (startsWith(data, '\x89PNG\r\n\x1a\n')) return 'image/png';
	if (startsWith(data, 'GIF8')) return 'image/gif';
	if (startsWith(data, 'RIFF') && startsWith(data, 'WEBP', 8)) return 'image/webp';
	if (startsWith(data, 'ftyp', 4)) return 'image/heic';
	return null;
}

/** Null if it is not text. */
function decode(data: Uint8Array) {
	const utf16 = startsWith(data, '\xff\xfe') ? 'utf-16le' : startsWith(data, '\xfe\xff') ? 'utf-16be' : null;
	if (utf16) return new TextDecoder(utf16).decode(data);
	if (data.includes(0)) return null;
	try {
		return new TextDecoder('utf-8', { fatal: true }).decode(data);
	} catch {
		return new TextDecoder('windows-1252').decode(data);
	}
}

/** `isTitle` says that the name is the title, and not maybe the first line. */
export async function importBody(
	learner: Learner,
	text: string,
	{ name = '', isTitle = false } = {}
): Promise<Imported> {
	if (text.length > BODY_MAX) return { problem: 'This is too long. Import it in parts.' };
	const clean = cleanBody(text, learner.learning.code);
	const { title, body } = isTitle && name ? { title: shorten(name), body: clean } : splitTitle(clean, name);
	if (!/\p{L}/u.test(body)) return { problem: 'There is no text in it.' };
	const id = await addText(learner.courseId);
	await fillText(id, learner, { title, body });
	return { id };
}

const COPIES_AT_ONCE = 2;
const NOT_SUPPORTED = 'This is not a text, a PDF or a photo.';

/** `mayAsk` counts a question to Claude, which only photos and short PDFs need. */
export async function importFiles(
	learner: Learner,
	files: { name: string; data: Uint8Array }[],
	mayAsk: () => boolean
): Promise<Imported | { later: string }> {
	const copy = async (sources: ClaudeFile[], fallback?: string) => {
		// They wait for their turn with Claude, and that can take a while.
		const size = sources.reduce((sum, { data }) => sum + data.length, 0);
		const release = holdFiles(`${learner.userId} copying`, size, COPIES_AT_ONCE);
		if (!release) return { later: BUSY };
		try {
			if (!mayAsk()) {
				release();
				return { later: TOO_MANY_REQUESTS };
			}
			const id = await addText(learner.courseId);
			startCopying(id, learner.courseId, sources, fallback);
			void jobFinished(textJob(id)).then(release);
			return { id };
		} catch (error) {
			release();
			throw error;
		}
	};

	const sources = files.map(({ data }) => ({ type: typeOf(data), data }));
	if (sources.length > 1 && sources.some(({ type }) => !type?.startsWith('image/')))
		return { problem: 'Choose one file, or several photos.' };
	const [first] = sources;
	if (!first) return { problem: 'Choose a file.' };
	const name = files[0]?.name.replace(/\.\w{1,5}$/, '').replace(/[_\s]+/g, ' ') ?? '';

	if (!first.type) {
		const text = decode(first.data);
		return text === null ? { problem: NOT_SUPPORTED } : importBody(learner, text, { name });
	}
	if (first.type === 'application/pdf') {
		const pdf = await readPdfApart(first.data);
		if (!pdf) return { problem: 'This PDF cannot be read. It may need a password.' };
		const isShort = pdf.pages <= PDF_PAGES_MAX && first.data.length <= PDF_MAX;
		// A few words can be on a scan too, such as a stamp or a page number.
		const hasText = pdf.text.length > pdf.pages * 100;
		if (isShort) {
			const fallback = hasText ? cleanBody(pdf.text, learner.learning.code) : '';
			return copy([{ type: first.type, data: first.data }], fallback);
		}
		if (hasText) return importBody(learner, pdf.text, { name, isTitle: true });
		return { problem: `This PDF is a scan. Import at most ${PDF_PAGES_MAX} pages at once.` };
	}
	if (sources.length > PHOTOS_MAX) return { problem: `At most ${PHOTOS_MAX} photos at once.` };
	const photos = sources.flatMap(({ type, data }) => (type ? [{ type, data }] : []));
	if (photos.some(({ type }) => type === 'image/heic'))
		return { problem: 'This browser cannot read HEIC photos. Save them as JPEG.' };
	if (photos.some(({ data }) => data.length > PHOTO_MAX))
		return { problem: 'A photo is too big. Make it smaller than 5 MB.' };
	return copy(photos);
}

/** The link that somebody has pasted, also without what it begins with. Null if it is something else. */
export function linkIn(pasted: string) {
	const text = pasted.trim();
	const link = /^https?:\/\/\S+$/i.test(text)
		? text
		: /^(?:[\p{L}\d-]+\.)+\p{L}{2,}(?:[/?#]\S*)?$/u.test(text)
			? `https://${text}`
			: null;
	return link === null ? null : URL.parse(link);
}

const PASTE = 'Copy its text there and paste it below.';
const UNREAD: Record<LinkFailure, string> = {
	address: 'This link cannot be opened. It has to be a page on the web that is open to everybody.',
	refused: `This page does not let the app in. ${PASTE}`,
	missing: 'There is no page at this link.',
	unreachable: 'This page does not answer. Try again later.',
	type: 'There is nothing to read at this link.',
	size: `This page is too big. ${PASTE}`
};
/** Shorter than that it is a menu or a note about cookies. */
const ARTICLE_MIN = 200;
/** What can be read without paying is seldom longer. */
const TEASER_MAX = 1500;

/** Opens a link and takes the article that is there, or the PDF. */
export async function importLink(
	learner: Learner,
	link: URL,
	mayAsk: () => boolean,
	/** Only for tests, see fetchLink. */
	isTrusted?: (url: URL) => boolean
): Promise<Imported | { later: string }> {
	const release = holdFiles(`${learner.userId} link`, PAGE_MAX);
	if (!release) return { later: BUSY };
	try {
		const { url, type, charset, data } = await fetchLink(link, { language: learner.learning.code, isTrusted });
		const imported = await (async () => {
			if (type !== 'page') {
				const name = unescape(url.pathname.split('/').at(-1) ?? '');
				return importFiles(learner, [{ name, data }], mayAsk);
			}
			const article = await readPageApart(data, charset);
			if (article?.isVideo) return { problem: 'This is a video, with nothing to read.' };
			const length = article?.text.length ?? 0;
			if (article?.isPaid && length < TEASER_MAX) return { problem: `Only the beginning of this article is free. ${PASTE}` };
			if (!article || length < ARTICLE_MIN) return { problem: `No article was found on this page. ${PASTE}` };
			return importBody(learner, article.text, { name: article.title, isTitle: true });
		})();
		if ('id' in imported) await setSources(imported.id, [url.href]);
		return imported;
	} catch (error) {
		if (error instanceof LinkError) return { problem: UNREAD[error.failure] };
		throw error;
	} finally {
		release();
	}
}
