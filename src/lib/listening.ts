export const CLIP_FORMS = ['conversation', 'message', 'announcement', 'story', 'interview'] as const;
export type ClipForm = (typeof CLIP_FORMS)[number];

export type Line = {
	/** Who says it, as written in the script. The same name has the same voice. */
	speaker: string;
	voice: Voice;
	text: string;
	/** What a voice reads: numbers, dates and abbreviations as words. Empty when it is the same. */
	spoken: string;
	/** In the native language. */
	meaning: string;
};

/** Two women and two men are enough to tell people apart. */
export const VOICES = ['woman', 'man', 'other-woman', 'other-man'] as const;
export type Voice = (typeof VOICES)[number];
