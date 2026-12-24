/** A topic of the path, as it is written down here. `path.ts` gives it its level. */
export type Draft = {
	/** Saved in the database, so it never changes. */
	id: string;
	title: string;
	/** What it is about in one line, the way they read it. */
	goal: string;
	/** What people can do after it. Saved by its place in the list, so the order never changes. */
	can: string[];
	/** The places of what is about understanding, so that understanding it is enough. */
	understanding?: number[];
	/** The places of what one has to hear: nothing that is written can show it. */
	aloud?: number[];
	/** What there is to talk about in it, so which words it brings. */
	words: string;
	/** The grammar it brings in, for each language that can be learned, in the order it is taught there. */
	grammar: Record<string, string>;
	/** What there is to hear and to say well, where it is about that. */
	sounds?: Record<string, string>;
};

/** The end of a chapter: a task in which all of it comes together, and nothing new. */
export type Review = Pick<Draft, 'id' | 'title' | 'goal' | 'can' | 'understanding'>;

export type ChapterDraft = {
	title: string;
	/** What people can do after it, the way they read it. */
	goal: string;
	units: Draft[];
	review: Review;
};
