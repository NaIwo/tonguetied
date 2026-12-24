import type { IconName } from './icons.ts';
import type { Way } from './server/ways.ts';

type Mode = {
	href: string;
	name: string;
	icon: IconName;
	/** A phone has room for six tabs. The other places are reached from Today there. */
	onlyWide?: boolean;
};

/** The parts of the app, as in the menu, named by what one does there. Each way of learning has its own. */
export const MODES: Mode[] = [
	{ href: '/today', name: 'Today', icon: 'home' },
	{ href: '/lessons', name: 'Talk', icon: 'lessons' },
	{ href: '/practice', name: 'Practice', icon: 'practice' },
	{ href: '/listening', name: 'Listen', icon: 'listening' },
	{ href: '/reading', name: 'Read', icon: 'reading' },
	{ href: '/words', name: 'Words', icon: 'words' },
	{ href: '/path', name: 'Path', icon: 'path', onlyWide: true },
	{ href: '/progress', name: 'Progress', icon: 'progress', onlyWide: true },
	{ href: '/settings', name: 'Settings', icon: 'settings', onlyWide: true }
];

/** Pages that fill a phone, so that the menu makes room for them. Their own way back stays. */
export const FULL_SCREEN = [
	'/learn/[unit]',
	'/lessons/[lesson]',
	'/listening/[clip]',
	'/practice/[round]',
	'/reading/[text]',
	'/words/review'
];

const PLACES: Record<Way, string> = {
	/** Of its own address: a topic has only one. */
	learn: '/learn',
	lesson: '/lessons',
	practice: '/practice',
	listening: '/listening',
	reading: '/reading'
};
/** The address of the place a way of learning belongs to. */
export const placeOf = (way: Way) => PLACES[way];
