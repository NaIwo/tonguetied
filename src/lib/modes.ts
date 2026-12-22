type Mode = { href: string; name: string; settings?: string };

/** The ways of learning. Each one is a tab, and can have its own page in the settings. */
export const MODES: Mode[] = [
	{ href: '/teacher', settings: '/settings/teacher', name: 'Teacher' },
	{ href: '/reading', name: 'Reading' },
	{ href: '/words', settings: '/settings/words', name: 'Words' }
];
