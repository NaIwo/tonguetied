// What somebody has been shown in guided lessons, for everything that comes after them: the talk about a
// topic, its exercises, texts and recordings are made of the very same phrases. Never of what was only
// written ahead, as they have not seen that yet.
import { phrasesOf, type GuideLine, type GuidePart, type GuideRule, type Phrase } from '../../learn.ts';
import { findGuide, listSeenGuides, type Guide } from './store.ts';

export type Taught = {
	unit: string;
	phrases: Phrase[];
	/** Null while they have not come to it. */
	rule: GuideRule | null;
	/** Of the talk at the end. */
	lines: GuideLine[];
	/** They have come to the end of it. */
	isOver: boolean;
};

export function inParts(unit: string, parts: GuidePart[], isOver: boolean): Taught {
	const rule = parts.find((part) => part.is === 'rule')?.rule ?? null;
	const lines = parts.flatMap((part) => (part.is === 'talk' ? part.lines : []));
	return { unit, phrases: phrasesOf(parts), rule, lines, isOver };
}
const of = ({ unit, parts, seen, finishedAt }: Guide) =>
	inParts(unit, finishedAt ? parts : parts.slice(0, seen), finishedAt !== null);

/** In this unit. Null if they have not begun with its guided lesson. */
export async function taughtIn(courseId: string, unit: string): Promise<Taught | null> {
	const guide = await findGuide(courseId, unit);
	return guide && (guide.seen || guide.finishedAt) ? of(guide) : null;
}

/** In all units, the first first. `phrases` of all of them together is what a beginner knows. */
export const listTaught = async (courseId: string): Promise<Taught[]> =>
	(await listSeenGuides(courseId)).map(of);

const PLAIN = /\*\*/g;
/** For a prompt. Empty when there is nothing. */
export function describeTaught({ phrases, rule, lines }: Taught) {
	const list = phrases.map(({ text, means, when }) => `- ${text} = ${means}${when && ` (${when})`}`);
	const table = rule?.table.map((row) => row.join(' | ')) ?? [];
	return [
		list.length && `Phrases:\n${list.join('\n')}`,
		rule && [`The rule: ${rule.title}. ${rule.text}`, ...table].join('\n').replace(PLAIN, ''),
		lines.length && `The talk they have put together:\n${lines.map(({ who, text }) => `${who}: ${text}`).join('\n')}`
	]
		.filter(Boolean)
		.join('\n\n');
}
