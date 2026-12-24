// What Claude makes while they do something else, in words: how long it will take, and what there is
// to see of it by now.

/** `copy` is a text that comes out of photos or a PDF. */
export const WORK_KINDS = ['round', 'clip', 'text', 'copy', 'guide'] as const;
export type WorkKind = (typeof WORK_KINDS)[number];

/** Something that is being made, was made or was not. Times are in seconds. */
export type Making = {
	/** It has been going on for so long. */
	since: number;
	/** What four of five like it have taken here. */
	takes: number;
	/** How much of it there is, when that can be counted. */
	written?: number;
	of?: number;
};

/** What to call a time, up to so many seconds. */
const TIMES = [
	[35, 'about half a minute'],
	[75, 'about a minute'],
	[150, 'about two minutes'],
	[Infinity, 'a few minutes']
] as const;

export const describeTime = (seconds: number) =>
	TIMES.find(([most]) => seconds <= most)?.[1] ?? 'a few minutes';

/** So little is left that a number would be wrong either way. */
const MOMENT = 8;
/** Longer than this many times what it usually takes is worth a word. */
const LATE = 1.3;

export const isLate = ({ since, takes }: Making) => since > takes * LATE + MOMENT;

/** When it will be there. */
export function describeWait(making: Making) {
	if (isLate(making)) return 'This takes longer than usual. It goes on by itself.';
	const left = making.takes - making.since;
	return left < MOMENT ? 'Ready in a moment.' : `Ready in ${describeTime(left)}.`;
}

/** How far a bar is, from 0 to 1. Without anything to count, it stops before the end. */
const NEARLY = 0.9;
export const shareOf = ({ since, takes, written = 0, of = 0 }: Making) =>
	of ? Math.max(0.03, written / of) : Math.min(NEARLY, Math.max(0.03, since / takes));
