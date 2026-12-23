import type { IconName } from './icons.ts';

type Mode = {
	href: string;
	name: string;
	icon: IconName;
	/** A phone has room for five tabs. The other places are reached from Today there. */
	onlyWide?: boolean;
};

/** The parts of the app, as in the menu. Each way of learning has its own. */
export const MODES: Mode[] = [
	{ href: '/today', name: 'Today', icon: 'home' },
	{ href: '/lessons', name: 'Lessons', icon: 'lessons', onlyWide: true },
	{ href: '/practice', name: 'Practice', icon: 'practice' },
	{ href: '/listening', name: 'Listening', icon: 'listening' },
	{ href: '/reading', name: 'Reading', icon: 'reading' },
	{ href: '/words', name: 'Words', icon: 'words' },
	{ href: '/settings', name: 'Settings', icon: 'settings', onlyWide: true }
];

/** Pages that fill a phone, so that the menu makes room for them. Their own way back stays. */
export const FULL_SCREEN = [
	'/lessons/[lesson]',
	'/practice/[round]',
	'/listening/[clip]',
	'/reading/[text]',
	'/words/review'
];
