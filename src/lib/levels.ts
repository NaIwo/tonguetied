/** The levels of the Common European Framework of Reference for Languages (CEFR). */
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_NAMES: Record<Level, string> = {
	A1: 'Beginner',
	A2: 'Elementary',
	B1: 'Intermediate',
	B2: 'Upper intermediate',
	C1: 'Advanced',
	C2: 'Proficient'
};

/** What people can do by the end of a level, the way they read it. */
export const CHECKPOINTS: Record<Level, string> = {
	A1: 'Get by when people speak slowly: introduce yourself, order, shop, find your way, make plans.',
	A2: 'Manage everyday life: trips, appointments, work, home. Compare things and tell what happened.',
	B1: 'Cope with most situations on your own. Tell stories, give advice, say what you hope for and why.',
	B2: 'Hold your own in long conversations. Argue a point, follow the news, write a formal letter.',
	C1: 'Speak without looking for words. Present, persuade, and choose the tone that fits.',
	C2: 'Understand practically everything, with its humour and allusions, and write in your own style.'
};

export const nextLevel = (level: Level): Level | null => LEVELS[LEVELS.indexOf(level) + 1] ?? null;

export const isLevel = (value: string): value is Level =>
	(LEVELS as readonly string[]).includes(value);
