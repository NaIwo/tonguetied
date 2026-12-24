/** What the app needs from an Anki package, whichever version of Anki wrote it. */
export type AnkiPackage = { noteTypes: AnkiNoteType[]; notes: AnkiNote[] };

export type AnkiNoteType = {
	id: string;
	name: string;
	fields: string[];
	templates: { name: string; front: string; back: string }[];
	cloze: boolean;
};

export type AnkiNote = {
	/** What Anki recognises a note by, in every collection. */
	guid: string;
	noteType: string;
	/** As plain text, in the order of the fields of the note type. */
	fields: string[];
	tags: string[];
	cards: AnkiCard[];
};

export type CardState = 'new' | 'learning' | 'review' | 'relearning';

export type AnkiCard = {
	/** Which template of the note type it is made of. */
	ord: number;
	/** Full name, with "::" between a deck and its subdeck. */
	deck: string;
	state: CardState;
	/** Null for new cards. */
	due: Date | null;
	/** Days between the last review and the next one; 0 while learning. */
	interval: number;
	/** Null if the collection does not use FSRS. */
	stability: number | null;
	difficulty: number | null;
	/** Of the older algorithm, SM-2, e.g. 2.5. Null if it was never set. */
	ease: number | null;
	reps: number;
	lapses: number;
	/** Of the steps of learning, the one it is on, from 0. */
	step: number;
	suspended: boolean;
	lastReview: Date | null;
	reviews: AnkiReview[];
};

export type AnkiReview = {
	at: Date;
	/** 1 again, 2 hard, 3 good, 4 easy. */
	rating: 1 | 2 | 3 | 4;
	/** The state of the card before it. */
	state: CardState;
	/** Days until the next review that followed from it; 0 while learning. */
	interval: number;
	/** How long the answer took, in milliseconds. */
	took: number;
};

export type AnkiExport = {
	noteType: {
		id: number;
		name: string;
		fields: string[];
		templates: { name: string; front: string; back: string }[];
		css: string;
		/** When its look was last changed; a newer one replaces the one Anki has. */
		changedAt: Date;
	};
	notes: (Pick<AnkiNote, 'guid'> & {
		/** Stays the same in every export. */
		id: number;
		/** As HTML. */
		fields: string[];
		tags: string[];
		changedAt: Date;
		cards: (AnkiCard & { id: number })[];
	})[];
	/** Files the cards use, such as fonts, by name. */
	media: Record<string, Uint8Array>;
	desiredRetention: number;
	/** The hour offset of the learner's days: minutes to add to UTC to get their local time. */
	utcOffset: number;
	now: Date;
};
