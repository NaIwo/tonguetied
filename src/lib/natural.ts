// The voices of ElevenLabs, for people who have entered a key of their own.
import type { Voice } from './listening.ts';

/** What the voices of `voice/` are called, which everybody has. */
export const BUILT_IN = 'Built-in';

/** `off`: the key stays, but the built-in voice reads. */
export const QUALITIES = ['best', 'cheap', 'off'] as const;
export type Quality = (typeof QUALITIES)[number];
export const QUALITY_NAMES: Record<Quality, string> = {
	best: 'Best',
	cheap: 'Half price',
	off: BUILT_IN
};

export const ROLE_NAMES: Record<Voice, string> = {
	woman: 'Woman',
	man: 'Man',
	'other-woman': 'Second woman',
	'other-man': 'Second man'
};

/** Which voice of the account reads whom. Whoever has none is read by the built-in one. */
/**
 * `language` is that of the person the voice was made from, or empty if nobody knows. `picked`: they have
 * picked it by hand although it is another one, see `withoutAccents` in cast.ts.
 */
export type Cast = Partial<Record<Voice, { id: string; name: string; language?: string; picked?: true }>>;

/** What the characters or seconds were bought for. */
export const PURPOSES = ['reading', 'recording', 'trial', 'hearing', 'pronunciation'] as const;
export type Purpose = (typeof PURPOSES)[number];

/** Why the built-in voice reads although there is a key. Each is said once. */
export const PROBLEMS = {
	limit: 'Your limit for this month is reached.',
	credits: 'The ElevenLabs credits for your key are used up.',
	key: 'ElevenLabs does not accept your key any more.',
	permission: 'Your ElevenLabs key lacks the permission “Text to Speech”.',
	refused: 'ElevenLabs refuses the voice you have chosen.'
};
export type Problem = keyof typeof PROBLEMS;
export const describeProblem = (problem: Problem) =>
	`${PROBLEMS[problem]} The built-in voice reads for now.`;

/** In whole dollars a month. */
export const LIMIT_MAX = 1000;
export const isLimit = (value: number) => Number.isInteger(value) && value >= 1 && value <= LIMIT_MAX;

/** What it costs, in millionths of a dollar, for people. */
export const dollars = (millionths: number) =>
	(millionths / 1_000_000).toLocaleString('en', { style: 'currency', currency: 'USD' });
