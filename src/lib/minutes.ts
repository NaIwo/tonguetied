// How long something takes the one who does it, so that nobody has to guess before they begin. For
// exercises see `minutesFor` in exercises/types.ts.
import type { Level } from './levels.ts';

const inMinutes = (minutes: number) => Math.max(1, Math.round(minutes));

/** Words read in a minute, with a look at what some of them mean. */
const READ: Record<Level, number> = { A1: 60, A2: 80, B1: 110, B2: 140, C1: 170, C2: 200 };
export const minutesToRead = (words: number, level: Level) => inMinutes(words / READ[level]);

/** Words said in a minute. */
const SAID = 130;
/** Once for what it is about, and once more for the questions. */
const TIMES = 2;
const EACH_QUESTION = 0.5;
export const minutesToListen = (words: number, questions: number) =>
	inMinutes((words / SAID) * TIMES + questions * EACH_QUESTION);

/** A lesson ends when they want it to. By then most of what it is about has come up. */
export const MINUTES_TO_TALK = 10;
