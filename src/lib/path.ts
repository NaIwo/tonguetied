// What there is to learn, in the order it is best learned in: situations first, with the words and the
// grammar they need. Themes come back at every level, and every chapter ends by using all of it. Ids are
// saved in the database, so they never change, and a unit that people have finished is not extended; new
// units get new ids, and what is put before the place where people are needs a migration that keeps it.
import type { Level } from './levels.ts';
import { A1 } from './path/a1.ts';
import { A2 } from './path/a2.ts';
import { B1 } from './path/b1.ts';
import { B2 } from './path/b2.ts';
import { C1 } from './path/c1.ts';
import { C2 } from './path/c2.ts';
import type { ChapterDraft, Draft, Review } from './path/chapter.ts';

export type Unit = Review &
	Partial<Omit<Draft, keyof Review>> & {
		level: Level;
		/** At the end of a chapter, what it brings together: nothing in it is new. */
		reviews?: Unit[];
	};

export type Chapter = Omit<ChapterDraft, 'units' | 'review'> & {
	level: Level;
	/** The last one is its review. */
	units: Unit[];
};

const written = { A1, A2, B1, B2, C1, C2 } satisfies Record<Level, ChapterDraft[]>;

export const CHAPTERS: Chapter[] = Object.entries(written).flatMap(([key, chapters]) =>
	chapters.map(({ units: drafts, review, ...chapter }) => {
		const level = key as Level;
		const units: Unit[] = drafts.map((draft) => ({ ...draft, level }));
		return { ...chapter, level, units: [...units, { ...review, level, reviews: units }] };
	})
);
export const UNITS: Unit[] = CHAPTERS.flatMap(({ units }) => units);

const byId = new Map(UNITS.map((unit) => [unit.id, unit]));
export const findUnit = (id: string | null) => (id ? (byId.get(id) ?? null) : null);
export const unitsOf = (level: Level) => UNITS.filter((unit) => unit.level === level);
export const chaptersOf = (level: Level) => CHAPTERS.filter((chapter) => chapter.level === level);
export const chapterOf = (unit: Unit) => CHAPTERS.find(({ units }) => units.includes(unit))!;

/** Whose view "they" is when it is not the learner's. */
const OTHERS = /\bask (?:somebody|others) .*|\bfor them\b/;
const YOU: Record<string, string> = { they: 'you', them: 'you', their: 'your', themselves: 'yourself' };

/** A can-do the way the learner reads it: "Say your name, where you are from and what you do". */
export function toLearner(can: string) {
	const text = can.replace(/^Can /, '');
	const others = OTHERS.exec(text);
	const said = text.replace(/\b(they|them|their|themselves)\b/g, (word, _, place: number) =>
		others && place >= others.index && place < others.index + others[0].length
			? word
			: (YOU[word] ?? word)
	);
	return said.charAt(0).toUpperCase() + said.slice(1);
}
