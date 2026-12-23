/** Lines on a field of 24 by 24. */
export const ICONS = {
	home: 'M4 11.5 12 4l8 7.5M6 10v9h4.5v-5h3v5H18v-9',
	path: 'M5 19.5h10.5a3.75 3.75 0 0 0 0-7.5h-7a3.75 3.75 0 0 1 0-7.5H19',
	progress: 'M5.5 19.5V14M12 19.5v-15m6.5 15V10',
	lessons: 'M12 4a8 7.5 0 0 1 0 15H4v-7.5A8 7.5 0 0 1 12 4Zm-3.5 6h7m-7 3.5h4.5',
	practice: 'm4.5 19.5 1-4.5L16 4.5 19.5 8 9 18.5l-4.5 1ZM13.5 7l3.5 3.5',
	listening:
		'M4.5 15v-2.5a7.5 7.5 0 0 1 15 0V15M7.5 13H6a1.5 1.5 0 0 0-1.5 1.5v3A1.5 1.5 0 0 0 6 19h1.5v-6Zm9 0H18a1.5 1.5 0 0 1 1.5 1.5v3A1.5 1.5 0 0 1 18 19h-1.5v-6Z',
	reading: 'M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5Zm0 0v13',
	words: 'M8 4h11a1.5 1.5 0 0 1 1.5 1.5V16M5 7.5h9.5A1.5 1.5 0 0 1 16 9v9.5a1.5 1.5 0 0 1-1.5 1.5H3.5V9A1.5 1.5 0 0 1 5 7.5Zm1.5 6.5h6',
	settings: 'M4 8h7m5 0h4M4 16h3m5 0h8M13.5 5.5v5m-4 3v5',
	back: 'm14.5 5-7 7 7 7',
	next: 'm9.5 5 7 7-7 7',
	more: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
	plus: 'M12 5v14M5 12h14',
	check: 'm5 13 4.5 4.5L19 7',
	skip: 'M7 12h10',
	close: 'M6 6l12 12M18 6 6 18',
	send: 'M12 19V5m-6 6 6-6 6 6',
	search: 'M10.5 4.5a6 6 0 1 1 0 12 6 6 0 0 1 0-12ZM15 15l5 5',
	filter: 'M4 7h16M7 12h10m-7 5h4',
	open: 'M10 5H5v14h14v-5M14 4h6v6m0-6-9 9',
	play: 'M8 5.5v13l10.5-6.5Z',
	pause: 'M8.5 5.5v13m7-13v13',
	previous: 'M18 6v12l-8.5-6ZM6 6v12',
	following: 'M6 6v12l8.5-6ZM18 6v12',
	speak: 'M4 9.5v5h3.5l4.5 4v-13l-4.5 4H4Zm11.5-.5a4.2 4.2 0 0 1 0 6m2.7-8.7a8 8 0 0 1 0 11.4',
	mute: 'M4 9.5v5h3.5l4.5 4v-13l-4.5 4H4Zm12 .2 4.6 4.6m0-4.6L16 14.3',
	microphone:
		'M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3ZM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3',
	keyboard: 'M4 6.5h16v11H4Zm3.5 3.5h.01m3 0h.01m3 0h.01m3 0h.01M8.5 14h7',
	stop: 'M6.5 6.5h11v11h-11Z',
	flag: 'M6.5 20.5V4H18l-2.75 4.5L18 13H6.5',
	undo: 'M9 5 4.5 9.5 9 14M5 9.5h9a5 5 0 0 1 0 10h-3'
} as const;
export type IconName = keyof typeof ICONS;
