// The voices of ElevenLabs, for people who have entered a key of their own.
import type { Voice } from './listening.ts';

/** `off`: the key stays, but this computer reads. */
export const QUALITIES = ['best', 'cheap', 'off'] as const;
export type Quality = (typeof QUALITIES)[number];
export const QUALITY_NAMES: Record<Quality, string> = {
	best: 'Best',
	cheap: 'Half the price',
	off: 'This computer'
};

export const ROLE_NAMES: Record<Voice, string> = {
	woman: 'Woman',
	man: 'Man',
	'other-woman': 'Second woman',
	'other-man': 'Second man'
};

/** Which voice of the account reads whom. Whoever has none is read by this computer. */
export type Cast = Partial<Record<Voice, { id: string; name: string }>>;

/** What the characters or seconds were bought for. */
export const PURPOSES = ['reading', 'recording', 'trial', 'hearing'] as const;
export type Purpose = (typeof PURPOSES)[number];

/** Why this computer reads although there is a key. Each is said once. */
export const PROBLEMS = {
	limit: 'Your limit for this month is reached.',
	credits: 'Your ElevenLabs account has no credits left.',
	key: 'ElevenLabs no longer accepts your key.',
	permission: 'Your ElevenLabs key may not read aloud.',
	refused: 'ElevenLabs does not let your plan use this voice.'
};
export type Problem = keyof typeof PROBLEMS;

/** In whole dollars a month. */
export const LIMIT_MAX = 1000;

/** What it costs, in millionths of a dollar, for people. */
export const dollars = (millionths: number) =>
	(millionths / 1_000_000).toLocaleString('en', { style: 'currency', currency: 'USD' });
