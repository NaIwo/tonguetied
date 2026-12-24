import { minutesFor, type LISTENING_KINDS } from './exercises/types.ts';
import type { IconName } from './icons.ts';

export const CLIP_FORMS = ['conversation', 'message', 'announcement', 'story', 'interview'] as const;
export type ClipForm = (typeof CLIP_FORMS)[number];
export const FORMS: Record<ClipForm, { name: string; about: string; icon: IconName }> = {
	conversation: { name: 'Two people talking', about: 'At a shop, at work, at home', icon: 'people' },
	message: { name: 'A voice message', about: 'From a friend or an office', icon: 'microphone' },
	announcement: { name: 'An announcement', about: 'At a station, in a shop', icon: 'megaphone' },
	story: { name: 'A story', about: 'Somebody tells what happened', icon: 'reading' },
	interview: { name: 'An interview', about: 'About a job, a place, a hobby', icon: 'question' }
};

/** How long a recording can be, in minutes. */
export const CLIP_LENGTHS = [1, 2, 4] as const;
export type ClipLength = (typeof CLIP_LENGTHS)[number];
/** How long it takes them altogether: it is heard twice, and so many questions come in between. */
export const minutesWith = (length: number, questions: number) => 2 * length + minutesFor(questions);

/** One kind of exercises for a whole recording, or none at all. */
export type ClipKind = (typeof LISTENING_KINDS)[number]['kind'] | 'none';

export type Line = {
	/** Who says it, as written in the script. The same name has the same voice. */
	speaker: string;
	voice: Voice;
	text: string;
	/** What a voice reads: numbers, dates and abbreviations as words. Empty when it is the same. */
	spoken: string;
	/** In the native language. */
	meaning: string;
	/** How it is said, see `isTone`. Most lines have none. */
	tone?: string;
};

/** Two women and two men are enough to tell people apart. */
export const VOICES = ['woman', 'man', 'other-woman', 'other-man'] as const;
export type Voice = (typeof VOICES)[number];
