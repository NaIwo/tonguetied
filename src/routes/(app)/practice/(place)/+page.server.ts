import { startPractice } from '#lib/server/practice/start.ts';
import { beQuiet, canTalkAgain, isQuiet } from '#lib/server/quiet.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	start: startPractice,

	/** "I can't talk now", or that they can again. */
	quiet: ({ cookies, url }) => {
		if (isQuiet(cookies)) canTalkAgain(cookies, url);
		else beQuiet(cookies, url);
	}
};
