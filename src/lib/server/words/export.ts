// Turns the vocabulary into an Anki package that looks like the cards in the app and carries on
// where the reviews here stopped.
import gabaritoExt from '@fontsource-variable/gabarito/files/gabarito-latin-ext-wght-normal.woff2?inline';
import gabarito from '@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2?inline';
import onestCyrillic from '@fontsource-variable/onest/files/onest-cyrillic-wght-normal.woff2?inline';
import onestExt from '@fontsource-variable/onest/files/onest-latin-ext-wght-normal.woff2?inline';
import onest from '@fontsource-variable/onest/files/onest-latin-wght-normal.woff2?inline';
import { and, eq, exists, getTableColumns, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import type { CardDesign } from '#lib/card-designs.ts';
import { highlight, sizeOf } from '#lib/cards/face.ts';
import base from '#lib/cards/base.css?raw';
import { writePackage } from '../anki/write.ts';
import type { AnkiExport } from '../anki/types.ts';
import { db } from '../db.ts';
import type { Clock } from '../day.ts';
import type { Learner } from '../learner.ts';
import { cards, reviews, words } from '../schema.ts';
import type { Rating } from '../../words.ts';
import { chunks, GUID_PREFIX, KNOWN_TAG } from './store.ts';

// Anki recognises the note type by its id. Its fields and the names of its templates must never
// change: Anki would then refuse updates of notes it already has. A new layout needs a new id.
export const NOTE_TYPE = 1_797_892_104_511;
const FIELDS = [
	'Word',
	'Meaning',
	'Example',
	'Example meaning',
	'Note',
	'Size',
	'Ask meaning',
	'Ask word',
	'Language',
	'Meaning language'
];

const big = (field: string, language: string) =>
	`<div class="tt-big" lang="{{${language}}}" dir="auto">{{${field}}}</div>`;
const asked = (field: string, language: string) =>
	`<div class="tt-asked" lang="{{${language}}}" dir="auto">{{${field}}}</div>`;
const WORD = ['Word', 'Language'] as const;
const MEANING = ['Meaning', 'Meaning language'] as const;
const card = (side: string, content: string) =>
	`<div class="tt mathjax_ignore"><div class="tt-card tt-${side} {{Size}}">${content}</div></div>`;
const MORE = `{{#Example}}<div class="tt-example" dir="auto"><div lang="{{Language}}">{{Example}}</div>{{#Example meaning}}<span lang="{{Meaning language}}" dir="auto">{{Example meaning}}</span>{{/Example meaning}}</div>{{/Example}}{{#Note}}<div class="tt-note" lang="{{Meaning language}}" dir="auto">{{Note}}</div>{{/Note}}`;

/** Each card only exists while its field is filled in, or Anki would add the ones that are missing. */
const TEMPLATES = [
	{
		name: 'Word to meaning',
		front: `{{#Ask meaning}}${card('front', big(...WORD))}{{/Ask meaning}}`,
		back: card('back', asked(...WORD) + big(...MEANING) + MORE)
	},
	{
		name: 'Meaning to word',
		front: `{{#Ask word}}${card('front', big(...MEANING))}{{/Ask word}}`,
		back: card('back', asked(...MEANING) + big(...WORD) + MORE)
	}
];
const ORDER = { recognise: 0, produce: 1 } as const;

const DESIGNS = import.meta.glob<string>('/src/lib/cards/*.css', {
	query: '?raw',
	import: 'default',
	eager: true
});

const FONTS = [
	['Gabarito Variable', 'gabarito-latin', gabarito],
	['Gabarito Variable', 'gabarito-latin-ext', gabaritoExt],
	['Onest Variable', 'onest-latin', onest],
	['Onest Variable', 'onest-latin-ext', onestExt],
	['Onest Variable', 'onest-cyrillic', onestCyrillic]
] as const;
const LATIN = 'U+0000-00FF, U+0131, U+0152-0153, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC';
const RANGES: Record<string, string> = {
	latin: LATIN,
	'latin-ext': 'U+0100-0130, U+0132-0151, U+0154-02BA, U+1E00-1E9F, U+1EF2-1EFF, U+2C60-2C7F',
	cyrillic: 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116'
};
/** Anki only keeps files that no field mentions if their names start like this. */
const fontFile = (name: string) => `_tonguetied-${name}.woff2`;

export function ankiCss(design: CardDesign) {
	// The design is not in the templates, so that changing it only changes the CSS.
	const own = (DESIGNS[`/src/lib/cards/${design}.css`] ?? '').replaceAll(`.tt-${design}`, '.tt');
	const ground = /--tt-ground:\s*([^;]+);/.exec(own)?.[1] ?? '#0a0909';
	const faces = FONTS.map(([family, name]) => {
		const range = RANGES[name.replace(/^[a-z]+-/, '')];
		return `@font-face {
	font-family: '${family}';
	src: url('${fontFile(name)}') format('woff2');
	font-weight: 100 900;
	unicode-range: ${range};
}`;
	});
	const css = [
		...faces,
		base,
		own,
		`html, body, #qa { height: 100%; margin: 0; }
.card, .card.nightMode, .card.night_mode { margin: 0; padding: 0; background: ${ground}; }
.tt { min-height: 100vh; }`
	].join('\n');
	// Older phones do not know the units of containers and would drop the whole line.
	return css.replace(/[\w-]+:[^;{}]*cqi[^;{}]*;/g, (line) => `${line.replaceAll('cqi', 'vw')} ${line}`);
}

const media = () =>
	Object.fromEntries(
		FONTS.map(([, name, url]) => [
			fontFile(name),
			new Uint8Array(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'))
		])
	);

export const WHICH = ['changed', 'mine', 'all', 'whole'] as const;
/**
 * changed: new or changed since the last export. mine: all that did not come from Anki. all: whatever has
 * flashcards. whole: every word there is, to bring back here later and not for Anki.
 */
export type Which = (typeof WHICH)[number];

const hasCards = exists(
	db
		.select({ one: sql`1` })
		.from(cards)
		.where(eq(cards.wordId, words.id))
);
const ready = (courseId: string) =>
	and(eq(words.courseId, courseId), sql`${words.meaning} <> ''`, hasCards);
const isMine = or(isNull(words.ankiGuid), sql`${words.ankiGuid} like ${`${GUID_PREFIX}%`}`);
const isChanged = or(isNull(words.exportedAt), sql`${words.updatedAt} > ${words.exportedAt}`);

/** How many words each choice would export. */
export async function countExports(courseId: string) {
	const [row] = await db
		.select({
			all: sql`count(*)`.mapWith(Number),
			mine: sql`count(*) filter (where ${isMine})`.mapWith(Number),
			changed: sql`count(*) filter (where ${and(isMine, isChanged)})`.mapWith(Number)
		})
		.from(words)
		.where(ready(courseId));
	return row ?? { all: 0, mine: 0, changed: 0 };
}

const escape = (text: string) =>
	text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		// Anki would play [sound:…] and run [latex].
		.replaceAll('[', '&#91;')
		// Would be read as a field or a gap.
		.replaceAll('{{', '{&#123;');

/** Anki's ids are moments. Several things from one moment get the next free ones. */
function idsFrom() {
	const used = new Set<number>();
	return (uuid: string) => {
		let id = parseInt(uuid.replaceAll('-', '').slice(0, 12), 16);
		while (used.has(id)) id++;
		used.add(id);
		return id;
	};
}

/** For a word that was never to be asked. Anki drops notes without a card. */
const placeholder = (wordId: string): typeof cards.$inferSelect => ({
	...{ id: wordId, wordId, direction: 'recognise', state: 'new', due: new Date(0), interval: 0, step: 0 },
	...{ stability: null, difficulty: null, reps: 0, lapses: 0, lastReview: null, suspended: true }
});

export type ExportOptions = {
	which: Which;
	deck: string;
	progress: boolean;
	design: CardDesign;
	/** In percent. */
	retention: number;
};

/** Of one export: they are all in memory at once. */
const REVIEWS_MAX = 250_000;

/** Writes the package, or returns null if there is nothing to export. */
export async function exportWords(
	{ courseId, learning, native }: Learner,
	{ which, deck, progress, design, retention }: ExportOptions,
	clock: Clock
) {
	const rows = await db
		.select()
		.from(words)
		.where(
			and(
				which === 'whole' ? eq(words.courseId, courseId) : ready(courseId),
				which === 'all' || which === 'whole' ? undefined : isMine,
				which === 'changed' ? isChanged : undefined
			)
		)
		.orderBy(words.id);
	if (!rows.length) return null;

	const cardsOf = new Map<string, (typeof cards.$inferSelect)[]>();
	const reviewsOf = new Map<string, (typeof reviews.$inferSelect)[]>();
	const group = <T>(map: Map<string, T[]>, key: string, item: T) => {
		const same = map.get(key);
		if (same) same.push(item);
		else map.set(key, [item]);
	};
	// The latest of each card, fewer when there are very many cards.
	const kept = Math.min(1000, Math.max(10, Math.floor(REVIEWS_MAX / rows.length)));
	for (const part of chunks(rows.map(({ id }) => id))) {
		const theirs = await db.select().from(cards).where(inArray(cards.wordId, part));
		for (const card of theirs) group(cardsOf, card.wordId, card);
		if (!progress) continue;
		const ranked = db
			.select({
				...getTableColumns(reviews),
				place: sql<number>`row_number() over (partition by ${reviews.cardId} order by ${reviews.at} desc)`.as('place')
			})
			.from(reviews)
			.innerJoin(cards, eq(cards.id, reviews.cardId))
			.where(inArray(cards.wordId, part))
			.as('ranked');
		const past = await db
			.select()
			.from(ranked)
			.where(lte(ranked.place, kept))
			.orderBy(ranked.at);
		for (const review of past) group(reviewsOf, review.cardId, review);
	}

	const noteId = idsFrom();
	const cardId = idsFrom();
	/** Notes that Anki has stay in the deck they are in. */
	const deckOf = (word: (typeof rows)[number]) =>
		(word.exportedAt && word.ankiDeck) || deck;
	const content: AnkiExport = {
		noteType: {
			id: NOTE_TYPE,
			name: 'Tonguetied',
			fields: FIELDS,
			templates: TEMPLATES,
			css: ankiCss(design),
			changedAt: clock.now
		},
		notes: rows.map((word) => {
			const own = cardsOf.get(word.id) ?? [placeholder(word.id)];
			const asks = (direction: 'recognise' | 'produce') =>
				own.some((card) => card.direction === direction) ? '1' : '';
			const example = highlight(word.example, word.term)
				.map(({ text, isWord }) => (isWord ? `<b>${escape(text)}</b>` : escape(text)))
				.join('');
			return {
				id: noteId(word.id),
				// The one it has in Anki, or it would be there twice.
				guid: word.ankiGuid ?? GUID_PREFIX + word.id,
				fields: [
					escape(word.term),
					escape(word.meaning),
					example,
					escape(word.exampleMeaning),
					escape(word.note),
					sizeOf(word),
					asks('recognise'),
					asks('produce'),
					learning.code,
					native.code
				],
				// Anki separates tags with spaces.
				tags: [
					...(word.topic ? [word.topic.replace(/\s+/g, '_')] : []),
					...(which === 'whole' && word.known ? [KNOWN_TAG] : [])
				],
				changedAt: word.updatedAt,
				cards: own.map((card) => {
					const past = reviewsOf.get(card.id) ?? [];
					const shared = {
						id: cardId(card.id),
						ord: ORDER[card.direction],
						deck: deckOf(word),
						ease: null,
						suspended: card.suspended || word.known
					};
					return progress && card.state !== 'new'
						? {
								...shared,
								state: card.state,
								due: card.due,
								interval: card.interval,
								stability: card.stability,
								difficulty: card.difficulty,
								reps: card.reps,
								lapses: card.lapses,
								step: card.step,
								lastReview: card.lastReview,
								reviews: past.map(({ at, rating, state, interval, took }) => ({
									at,
									rating: rating as Rating,
									state,
									interval,
									took
								}))
							}
						: {
								...shared,
								state: 'new' as const,
								due: null,
								interval: 0,
								stability: null,
								difficulty: null,
								reps: 0,
								lapses: 0,
								step: 0,
								lastReview: null,
								reviews: []
							};
				})
			};
		}),
		media: media(),
		desiredRetention: retention / 100,
		utcOffset: clock.utcOffset,
		now: clock.now
	};
	const file = writePackage(content);
	if (which === 'whole') return { file, words: rows.length };

	await db.transaction(async (tx) => {
		for (const part of chunks(rows))
			await tx
				.update(words)
				.set({ exportedAt: clock.now, ankiDeck: sql`case when ${words.exportedAt} is not null and ${words.ankiDeck} is not null then ${words.ankiDeck} else ${deck} end` })
				.where(inArray(words.id, part.map(({ id }) => id)));
	});
	return { file, words: rows.length };
}
